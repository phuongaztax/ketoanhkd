import { describe, it, expect, beforeAll } from "vitest";
import { eq } from "drizzle-orm";
import { seededDb, customerId } from "./helpers/db";
import { getDb, schema as s } from "@/db";
import { saveDocuments, toDocInput } from "@/lib/documents-service";
import { emptyInvoice } from "@/lib/import/types";
import { importStatement } from "@/lib/bank/service";
import { guardCustomerSettings, guardOpeningChange } from "@/lib/settings-guard";

let lan: typeof s.users.$inferSelect;
beforeAll(async () => {
  const db = await seededDb();
  [lan] = await db.select().from(s.users).where(eq(s.users.email, "lan@ketoanhkd.local"));
}, 60000);

const inv = (over: Partial<ReturnType<typeof emptyInvoice>>) => ({ ...emptyInvoice(), date: "2026-12-28", sellerTaxCode: "8000000022", buyerTaxCode: "0101234567", subtotal: 1_000_000, total: 1_000_000, description: "Tiệc", ...over });

describe("[review 1] trùng hóa đơn qua PDF (số 0 đầu) và XML", () => {
  it("00000777 / 1c26tpp trùng với 777 / 1C26TPP", async () => {
    const id = await customerId("KH02");
    const xml = await toDocInput(id, inv({ series: "1C26TPP", number: "777" }), { defaultKind: "purchase", source: "xml" });
    expect((await saveDocuments(lan, id, [xml])).saved).toBe(1);
    const pdf = await toDocInput(id, inv({ series: " 1c26tpp ", number: "00000777" }), { defaultKind: "purchase", source: "pdf" });
    const r = await saveDocuments(lan, id, [pdf]);
    expect(r.saved).toBe(0);
    expect(r.duplicates).toHaveLength(1);
  });
});

describe("[review 3] nhóm ngành / khoản mục chi phí không hợp lệ", () => {
  it("nhóm N7 bị từ chối; khoản mục 'a)' chuẩn hóa thành 'a'; 'NVL' bị từ chối", async () => {
    const id = await customerId("KH03");
    await expect(toDocInput(id, inv({ sellerTaxCode: "8000000033", number: "901", industryGroup: "N7" }), { defaultKind: "sale", source: "excel" })).rejects.toThrow(/nhóm ngành/i);
    const ok = await toDocInput(id, inv({ sellerTaxCode: "0300000001", buyerTaxCode: "8000000033", number: "902", costCategory: "a)" }), { defaultKind: "purchase", source: "excel" });
    expect(ok.costCategory).toBe("a");
    await expect(toDocInput(id, inv({ sellerTaxCode: "0300000001", buyerTaxCode: "8000000033", number: "903", costCategory: "NVL" }), { defaultKind: "purchase", source: "excel" })).rejects.toThrow(/khoản mục/i);
  });
});

describe("[review 4] tải lại sao kê không nhân đôi giao dịch", () => {
  it("file trùng → không thêm; file chồng lấn → chỉ thêm phần mới; 2 dòng giống hệt trong 1 file vẫn giữ đủ 2", async () => {
    const id = await customerId("KH03");
    const db = await getDb();
    const [acc] = await db.select().from(s.bankAccounts).where(eq(s.bankAccounts.customerId, id));
    const t1 = { date: "2026-11-02", description: "KHACH CK TIEN HANG", amountIn: 500_000, amountOut: 0 };
    const t2 = { date: "2026-11-03", description: "PHI SMS", amountIn: 0, amountOut: 11_000 };
    const first = await importStatement(lan, id, acc.id, "a.csv", [t1, t1, t2], null);
    expect(first.inserted).toBe(3);
    const again = await importStatement(lan, id, acc.id, "a.csv", [t1, t1, t2], null);
    expect(again.inserted).toBe(0);
    expect(again.skippedDuplicate).toBe(3);
    const t3 = { date: "2026-11-04", description: "KHACH CK", amountIn: 200_000, amountOut: 0 };
    const overlap = await importStatement(lan, id, acc.id, "b.csv", [t2, t3, { ...t1, description: "khach ck tien hang " }], null);
    expect(overlap.inserted).toBe(1);
  });
});

describe("[review 2] thông số ảnh hưởng số liệu bị khóa khi có kỳ đã xong", () => {
  it("đổi số dư đầu kỳ / phương pháp thuế → từ chối; đổi tên, email → được", async () => {
    const id = await customerId("KH02"); // Q1–Q3/2026 đã xong
    const db = await getDb();
    const [c] = await db.select().from(s.customers).where(eq(s.customers.id, id));
    await expect(guardCustomerSettings(id, c, { ...c, openingCash: c.openingCash + 1 })).rejects.toThrow(/khóa/);
    await expect(guardCustomerSettings(id, c, { ...c, taxMethod: "income" })).rejects.toThrow(/khóa/);
    await expect(guardCustomerSettings(id, c, { ...c, industryGroups: [...c.industryGroups].reverse() })).resolves.toBeUndefined();
    await expect(guardCustomerSettings(id, c, { ...c, name: "Tên mới", emails: ["x@y.vn"] })).resolves.toBeUndefined();
    await expect(guardOpeningChange(id)).rejects.toThrow(/khóa/);
  });
  it("khách chưa có kỳ nào đã xong → cho đổi", async () => {
    const db = await getDb();
    const [c] = await db.insert(s.customers).values({ code: "KH99", name: "Mới", taxCode: "8000000099", taxMethod: "ratio", filingFrequency: "quarter", industryGroups: ["N1"] }).returning();
    await expect(guardCustomerSettings(c.id, c, { ...c, openingCash: 5 })).resolves.toBeUndefined();
    await expect(guardOpeningChange(c.id)).resolves.toBeUndefined();
  });
});

describe("[review 7] lọc danh sách khách theo kỳ", () => {
  it("chọn Q3/2026 → khách khai quý hiện trạng thái Q3, khách khai năm hiện kỳ năm 2026", async () => {
    const { listCustomers } = await import("@/lib/customers-service");
    const db = await getDb();
    const [admin] = await db.select().from(s.users).where(eq(s.users.email, "admin@ketoanhkd.local"));
    const rows = await listCustomers(admin, "2026-12-20", "2026-Q3");
    const kh02 = rows.find((r) => r.code === "KH02")!, kh01 = rows.find((r) => r.code === "KH01")!;
    expect(kh02.periodKey).toBe("2026-Q3");
    expect(kh02.status).toBe("da_xong");
    expect(kh02.quarterKey).toBe("2026-Q3");
    expect(kh01.periodKey).toBe("2026");
  });
});
