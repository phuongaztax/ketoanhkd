import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { schema as s, type DB } from "./index";
import { defaultTaxParams } from "../lib/tax/default-params";
import { groupFromRevenue } from "../lib/tax/household";
import { loadSample } from "../lib/sample/load-sample";
import { periodRange, freqKind, type Frequency } from "../lib/tax/periods";

export const DEFAULT_TEMPLATES = {
  first: {
    subject: "[{ten_khach}] Đề nghị gửi chứng từ {ky}",
    body: `Kính gửi Quý khách {ten_khach} (MST {mst}),

{ky} đã kết thúc. Để kịp lập sổ sách và tờ khai thuế đúng hạn, đề nghị Quý khách gửi cho chúng tôi các chứng từ sau trước ngày {han_gui}:

{danh_sach_chung_tu}

Mọi thắc mắc xin liên hệ nhân viên phụ trách: {nhan_vien} — {sdt_nhan_vien}.

Trân trọng.`,
  },
  reminder: {
    subject: "[{ten_khach}] Nhắc lần {lan_nhac}: gửi chứng từ {ky}",
    body: `Kính gửi Quý khách {ten_khach} (MST {mst}),

Chúng tôi chưa nhận được chứng từ {ky} của Quý khách (nhắc lần {lan_nhac}). Hạn gửi: {han_gui}.

Chứng từ cần gửi:
{danh_sach_chung_tu}

Nếu Quý khách đã gửi, xin bỏ qua email này. Liên hệ: {nhan_vien} — {sdt_nhan_vien}.

Trân trọng.`,
  },
};

const RULES: [string, "in" | "out" | "any", string][] = [
  ["lai tien gui|tra lai", "in", "Thu khác (lãi tiền gửi)"],
  ["nop tien mat|nop tm", "in", "Nộp tiền mặt vào tài khoản"],
  ["rut tien|rut tm|atm", "out", "Rút tiền mặt"],
  ["luong|tien cong", "out", "Chi lương"],
  ["thue|ngan sach|kbnn", "out", "Nộp thuế"],
  ["phi|sms|quan ly tai khoan", "out", "Phí ngân hàng"],
  ["tien dien|evn|tien nuoc", "out", "Chi phí dịch vụ mua ngoài"],
  ["thue nha|thue kho|tien nha", "out", "Chi phí dịch vụ mua ngoài"],
  ["thanh toan|ck|chuyen khoan|tt", "in", "Doanh thu bán hàng"],
  ["thanh toan|ck|chuyen khoan|tt", "out", "Chi mua hàng"],
];

export async function seedDatabase(db: DB) {
  const existing = await db.select().from(s.users).limit(1);
  if (existing.length) {
    console.log("Đã có dữ liệu — bỏ qua seed. Chạy `npm run db:reset` để làm lại.");
    return;
  }
  const hash = (p: string) => bcrypt.hashSync(p, 10);
  const [admin] = await db.insert(s.users).values({ email: "admin@ketoanhkd.local", name: "Quản trị", passwordHash: hash("Admin@123"), role: "admin", phone: "0900000000" }).returning();
  const [lan] = await db.insert(s.users).values({ email: "lan@ketoanhkd.local", name: "Nguyễn Thị Lan", passwordHash: hash("Nhanvien@123"), role: "staff", phone: "0901111111" }).returning();
  const [hung] = await db.insert(s.users).values({ email: "hung@ketoanhkd.local", name: "Trần Văn Hùng", passwordHash: hash("Nhanvien@123"), role: "staff", phone: "0902222222" }).returning();

  await db.insert(s.taxParams).values({ effectiveFrom: "2026-01-01", data: defaultTaxParams, note: "Khởi tạo theo file mẫu thử (cần xác minh văn bản gốc)", createdBy: admin.id });
  await db.insert(s.emailTemplates).values([{ key: "first", ...DEFAULT_TEMPLATES.first }, { key: "reminder", ...DEFAULT_TEMPLATES.reminder }]);
  await db.insert(s.categoryRules).values(RULES.map(([pattern, direction, category], i) => ({ pattern, direction, category, priority: 100 + i })));

  // Khách thử nghiệm từ file Excel mẫu
  const sample = await loadSample();
  const assignee: Record<string, number> = { KH01: lan.id, KH02: lan.id, KH03: hung.id };
  const statusQ4: Record<string, (typeof s.periodStatuses)[number]> = { KH01: "chua_nhan", KH02: "dang_lam", KH03: "da_nhan" };
  for (const c of sample.customers) {
    const isKH03 = c.code === "KH03";
    const openingRevenueByGroup = c.code === "KH02" ? sample.kh02PriorByGroup : c.priorRevenue ? { [c.group]: c.priorRevenue } : {};
    const freq: Frequency = c.method === "exempt" ? "year" : "quarter";
    const [cust] = await db.insert(s.customers).values({
      code: c.code, name: c.name, taxCode: c.taxCode, address: c.address, businessLocation: c.address,
      ownerName: { KH01: "Nguyễn Văn An", KH02: "Lê Thị Cúc", KH03: "Phạm Minh Phát" }[c.code],
      emails: [`${c.code.toLowerCase()}@example.com`], phone: "0912345678",
      assignedUserId: assignee[c.code], taxMethod: c.method, filingFrequency: freq,
      revenueGroup: c.method === "exempt" ? 1 : c.method === "ratio" ? 2 : Math.max(2, groupFromRevenue(defaultTaxParams, c.expectedAnnual)),
      industryGroups: c.code === "KH02" ? ["N4", "N1"] : [c.group],
      expectedAnnualRevenue: c.expectedAnnual, openingDate: "2026-09-30",
      openingCash: isKH03 ? sample.kh03Opening.cash : 0, openingRevenueByGroup,
    }).returning();
    const [bank] = await db.insert(s.bankAccounts).values({
      customerId: cust.id, code: "VCB", bankName: "Vietcombank",
      accountNo: { KH01: "0011000111111", KH02: "0011000123456", KH03: "0071000654321" }[c.code]!,
      openingBalance: isKH03 ? sample.kh03Opening.vcb : 0,
    }).returning();
    let itemId: number | null = null;
    if (isKH03) {
      const [item] = await db.insert(s.inventoryItems).values({ customerId: cust.id, name: "Xi măng PCB40", unit: "bao", openingQty: sample.kh03Opening.xmQty, openingUnitPrice: sample.kh03Opening.xmPrice }).returning();
      itemId = item.id;
    }
    for (const d of sample.docs.filter((x) => x.customerCode === c.code)) {
      const revenue = d.type === "BR" || (d.type === "CTK" && !!d.industryGroup && !d.costCategory);
      const kind = d.type === "BR" ? "sale" : d.type === "MV" ? "purchase" : "other";
      const [doc] = await db.insert(s.documents).values({
        customerId: cust.id, kind, direction: revenue ? "revenue" : "expense",
        series: d.series, number: d.number, date: d.date,
        sellerName: kind === "sale" ? c.name : d.partner, sellerTaxCode: kind === "sale" ? c.taxCode : d.partnerTaxCode,
        buyerName: kind === "sale" ? d.partner : c.name, buyerTaxCode: kind === "sale" ? d.partnerTaxCode : c.taxCode,
        description: d.description, industryGroup: d.industryGroup, costCategory: d.costCategory,
        subtotal: d.subtotal, vat: d.vat, total: d.subtotal + d.vat,
        paymentMethod: d.payment === "TM" ? "cash" : d.payment === "VCB" ? `bank:${bank.id}` : "none",
        source: "seed", createdBy: assignee[c.code],
      }).returning();
      if (d.inventoryQty && itemId) {
        await db.insert(s.documentLines).values({ documentId: doc.id, itemName: "Xi măng PCB40", unit: "bao", qty: d.inventoryQty, unitPrice: Math.round(d.subtotal / d.inventoryQty), amount: d.subtotal, vatAmount: d.vat, inventoryItemId: itemId });
      }
    }
    for (let q = 1; q <= 4; q++) {
      const kind = freqKind(freq);
      if (kind === "Y" && q > 1) break;
      const r = periodRange(kind, 2026, kind === "Y" ? 1 : q);
      await db.insert(s.periods).values({
        customerId: cust.id, key: r.key, start: r.start, end: r.end,
        status: kind === "Y" ? statusQ4[c.code] : q < 4 ? "da_xong" : statusQ4[c.code],
      });
    }
  }
  // Đã nhận chứng từ Q1–Q3 cho mọi khách; Q4: KH02, KH03 đã nhận, KH01 chưa (để thử email nhắc)
  for (const c of await db.select().from(s.customers)) {
    for (const q of [1, 2, 3, 4]) {
      if (q === 4 && c.code === "KH01") continue;
      await db.insert(s.docReceipts).values({ customerId: c.id, quarterKey: `2026-Q${q}`, receivedBy: c.assignedUserId });
    }
  }
  const all = await db.select({ code: s.customers.code }).from(s.customers);
  console.log(`Seed xong: 3 người dùng, ${all.length} khách. Đăng nhập admin@ketoanhkd.local / Admin@123`);
  void eq;
}
