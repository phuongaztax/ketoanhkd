import type { LedgerBundle } from "@/lib/ledger-service";
import type { GroupResult, RevenueRow } from "@/lib/tax/engine";
import { formatDateVN } from "@/lib/tax/periods";
import { computeS3a } from "@/lib/tax/s3a";

export type Cell = string | number | null;
export type DocRow = { cells: Cell[]; kind?: "data" | "group" | "total" | "grand" | "note" };
export type Column = { label: string; num?: boolean; pct?: boolean; width?: number };
export type LedgerDoc = {
  sheet: string;
  code: string;
  title: string;
  subtitle: string;
  info: [string, string][];
  columns: Column[];
  colLetters?: string[];
  rows: DocRow[];
  notes?: string[];
  signer: string;
  draft?: boolean; // bố cục mô phỏng
};

const CIRCULAR = "(Kèm theo Thông tư số 152/2025/TT-BTC ngày 31/12/2025 của Bộ trưởng Bộ Tài chính)";
const pct = (r: number) => `${(r * 100).toLocaleString("vi-VN", { maximumFractionDigits: 2 })}%`;

function header(b: LedgerBundle): [string, string][] {
  const c = b.customer;
  return [
    ["Hộ, cá nhân kinh doanh", c.name],
    ["Địa chỉ", c.address ?? ""],
    ["Mã số thuế", c.taxCode],
    ["Địa điểm kinh doanh", c.businessLocation ?? c.address ?? ""],
    ["Kỳ kê khai", b.period.label],
    ["Đơn vị tính", "đồng"],
  ];
}
const SIGN = "NGƯỜI ĐẠI DIỆN HỘ KINH DOANH/CÁ NHÂN KINH DOANH";
const revRows = (rows: RevenueRow[]): DocRow[] => rows.map((r) => ({ cells: [r.ref, formatDateVN(r.date), r.description, r.amount] }));

function revenueBook(b: LedgerBundle, code: "S2a-HKD" | "S2b-HKD", groups: GroupResult[], withPit: boolean): LedgerDoc {
  const rows: DocRow[] = [];
  groups.forEach((g, i) => {
    rows.push({ cells: [g.code, null, `Ngành nghề: ${g.name}`, null], kind: "group" });
    rows.push(...revRows(g.rows));
    rows.push({ cells: [null, null, `Tổng cộng (${i + 1})`, g.revenue], kind: "total" });
    rows.push({ cells: [null, null, `Thuế GTGT (${pct(g.vatRate)})`, g.vat] });
    if (withPit) rows.push({ cells: [null, null, `Thuế TNCN (${pct(g.pitRate)} × ${g.pitBase.toLocaleString("vi-VN", { maximumFractionDigits: 0 })} lũy kế sau trừ ngưỡng − đã kê khai ${g.pitPrior.toLocaleString("vi-VN")})`, g.pit] });
  });
  rows.push({ cells: [null, null, "Tổng số thuế GTGT phải nộp", groups.reduce((a, g) => a + g.vat, 0)], kind: "grand" });
  if (withPit) rows.push({ cells: [null, null, "Tổng số thuế TNCN phải nộp", groups.reduce((a, g) => a + g.pit, 0)], kind: "grand" });
  return {
    sheet: code, code, title: "SỔ DOANH THU BÁN HÀNG HÓA, DỊCH VỤ", subtitle: CIRCULAR, info: header(b),
    columns: [{ label: "Số hiệu" }, { label: "Ngày, tháng" }, { label: "Diễn giải", width: 60 }, { label: "Số tiền", num: true }],
    colLetters: ["A", "B", "C", "1"], rows, signer: SIGN,
  };
}

export function buildDocs(b: LedgerBundle): LedgerDoc[] {
  const r = b.result;
  const docs: LedgerDoc[] = [];
  const c = b.customer;

  if (r.s1a) {
    docs.push({
      sheet: "S1a-HKD", code: "S1a-HKD", title: "SỔ DOANH THU BÁN HÀNG HÓA, DỊCH VỤ", subtitle: CIRCULAR, info: header(b),
      columns: [{ label: "Ngày tháng" }, { label: "Diễn giải", width: 60 }, { label: "Số tiền", num: true }], colLetters: ["A", "B", "1"],
      rows: [...r.s1a.rows.map((x) => ({ cells: [formatDateVN(x.date), x.description, x.amount] as Cell[] })), { cells: [null, "Tổng cộng", r.s1a.total], kind: "total" }],
      signer: SIGN,
    });
    const a = r.annual!;
    docs.push({
      sheet: "01-TKN-CNKD", code: "01/TKN-CNKD", title: "THÔNG BÁO DOANH THU CỦA HỘ KINH DOANH, CÁ NHÂN KINH DOANH", subtitle: "Dành cho hộ có doanh thu năm không vượt ngưỡng chịu thuế",
      info: [["[01] Kỳ tính thuế", `Năm ${b.period.start.slice(0, 4)}`], ["[04] Người nộp thuế", c.name], ["[05] Mã số thuế", c.taxCode], ["[06] Địa chỉ kinh doanh", c.businessLocation ?? c.address ?? ""]],
      columns: [{ label: "STT" }, { label: "Chỉ tiêu", width: 60 }, { label: "Mã chỉ tiêu" }, { label: "Số tiền", num: true }],
      rows: [
        { cells: [1, "Doanh thu từ đầu năm đến trước kỳ", "[08]", a.priorRevenue] },
        { cells: [2, `Doanh thu ${b.period.label}`, "[09]", a.periodRevenue] },
        { cells: [3, "Tổng doanh thu lũy kế năm", "[10]", a.revenue], kind: "total" },
        { cells: [4, "Ngưỡng không chịu thuế", null, a.threshold] },
        { cells: [null, "Kết luận", null, a.exceeds ? "VƯỢT NGƯỠNG — chuyển kê khai 01/CNKD" : "Không phải nộp thuế GTGT, TNCN"], kind: "grand" },
      ],
      notes: ["Bố cục mô phỏng — chưa đối chiếu mẫu gốc; mã chỉ tiêu [..] là tạm đặt.", "Hạn nộp: 31/01 năm sau (cần xác minh)."],
      signer: "NGƯỜI NỘP THUẾ / CHỦ HỘ KINH DOANH", draft: true,
    });
  }

  if (r.s2a) {
    docs.push(revenueBook(b, "S2a-HKD", r.s2a.groups, true));
  }
  if (r.s2b) {
    docs.push(revenueBook(b, "S2b-HKD", r.s2b.groups, false));
    const s2c = r.s2c!;
    docs.push({
      sheet: "S2c-HKD", code: "S2c-HKD", title: "SỔ CHI TIẾT DOANH THU, CHI PHÍ", subtitle: CIRCULAR, info: header(b),
      columns: [{ label: "Số hiệu" }, { label: "Ngày, tháng" }, { label: "Diễn giải", width: 70 }, { label: "Số tiền", num: true }], colLetters: ["A", "B", "C", "1"],
      rows: [
        { cells: [null, null, "1. Doanh thu bán hàng hóa, dịch vụ", s2c.revenue], kind: "total" },
        { cells: [null, null, "2. Chi phí hợp lý", s2c.costTotal], kind: "total" },
        ...s2c.costs.map((x) => ({ cells: [x.code, null, `${x.code}) ${x.name}`, x.amount] as Cell[] })),
        { cells: [null, null, "3. Chênh lệch (3) = (1) − (2)", s2c.diff], kind: "total" },
        { cells: [null, null, `Thuế suất TNCN (${s2c.bandLabel})`, pct(s2c.rate)] },
        { cells: [null, null, "4. Tổng số thuế TNCN phải nộp", s2c.pit], kind: "grand" },
      ],
      notes: ["Tạm tính theo kỳ; quyết toán năm theo mẫu 02/CNKD-TNCN-QTT."],
      signer: SIGN,
    });
    for (const it of r.s2d ?? []) {
      docs.push({
        sheet: (r.s2d!.length > 1 ? `S2d-${it.name}` : "S2d-HKD").slice(0, 31).replace(/[\\/?*[\]:]/g, ""), code: "S2d-HKD",
        title: "SỔ CHI TIẾT VẬT LIỆU, DỤNG CỤ, SẢN PHẨM, HÀNG HÓA", subtitle: CIRCULAR,
        info: [...header(b), ["Tên vật liệu, dụng cụ, sản phẩm, hàng hóa", `${it.name} (${it.unit})`]],
        columns: [{ label: "Số hiệu" }, { label: "Ngày tháng" }, { label: "Diễn giải", width: 40 }, { label: "ĐVT" }, { label: "Đơn giá", num: true },
          { label: "Nhập — SL", num: true }, { label: "Nhập — Thành tiền", num: true }, { label: "Xuất — SL", num: true }, { label: "Xuất — Thành tiền", num: true }, { label: "Tồn — SL", num: true }, { label: "Tồn — Thành tiền", num: true }, { label: "Ghi chú" }],
        colLetters: ["A", "B", "C", "D", "1", "2", "3", "4", "5", "6", "7", "8"],
        rows: [
          { cells: [null, null, "Số dư đầu kỳ", it.unit, it.openingUnitPrice, null, null, null, null, it.openingQty, it.openingValue, null], kind: "total" },
          ...it.rows.map((x) => ({ cells: [x.ref, formatDateVN(x.date), x.description, it.unit, x.unitPrice, x.inQty || null, x.inValue || null, x.outQty || null, x.outValue || null, x.balanceQty, null, null] as Cell[] })),
          { cells: [null, null, "Cộng phát sinh trong kỳ", null, null, it.inQty, it.inValue, it.outQty, it.outValue, null, null, null], kind: "total" },
          { cells: [null, null, "Đơn giá xuất kho bình quân cả kỳ", null, it.avgOutPrice, null, null, null, null, null, null, null] },
          { cells: [null, null, "Số dư cuối kỳ", null, null, null, null, null, null, it.endQty, it.endValue, null], kind: "grand" },
        ],
        signer: SIGN,
      });
    }
    const cashRows: DocRow[] = [];
    (r.s2e ?? []).forEach((a, i) => {
      const isCash = a.code === "TM";
      cashRows.push({ cells: [null, null, `${i + 1}. ${a.title}${a.source === "statement" ? " (theo sao kê)" : ""}`, null, null], kind: "group" });
      cashRows.push({ cells: [null, null, isCash ? "Tiền mặt đầu kỳ" : "Tiền gửi đầu kỳ", a.opening, null] });
      cashRows.push(...a.rows.map((x) => ({ cells: [x.ref, formatDateVN(x.date), x.description, x.in || null, x.out || null] as Cell[] })));
      cashRows.push({ cells: [null, null, isCash ? "Tổng tiền thu vào trong kỳ" : "Tổng gửi vào trong kỳ", a.totalIn, null], kind: "total" });
      cashRows.push({ cells: [null, null, isCash ? "Tổng tiền chi ra trong kỳ" : "Tổng tiền rút ra trong kỳ", null, a.totalOut], kind: "total" });
      cashRows.push({ cells: [null, null, isCash ? "Tiền mặt tồn cuối kỳ" : "Tiền gửi cuối kỳ", a.closing, null], kind: "grand" });
    });
    docs.push({
      sheet: "S2e-HKD", code: "S2e-HKD", title: "SỔ CHI TIẾT TIỀN", subtitle: CIRCULAR, info: header(b),
      columns: [{ label: "Số hiệu" }, { label: "Ngày tháng" }, { label: "Diễn giải", width: 60 }, { label: "Thu/Gửi vào", num: true }, { label: "Chi/Rút ra", num: true }],
      colLetters: ["A", "B", "C", "1", "2"], rows: cashRows, signer: SIGN,
    });
  }

  if (b.otherTaxes.length) {
    const { rows, totals } = computeS3a(b.otherTaxes);
    const pctTxt = (x: number) => (x ? `${(x * 100).toLocaleString("vi-VN", { maximumFractionDigits: 2 })}%` : null);
    const z = (n: number) => n || null;
    docs.push({
      sheet: "S3a-HKD", code: "S3a-HKD", title: "SỔ THEO DÕI NGHĨA VỤ THUẾ KHÁC", subtitle: CIRCULAR, info: header(b),
      columns: [{ label: "Ngày tháng ghi sổ" }, { label: "Diễn giải", width: 34 }, { label: "Lượng hàng hóa, dịch vụ chịu thuế", num: true }, { label: "Mức thuế tuyệt đối", num: true },
        { label: "Giá tính thuế/01 đơn vị", num: true }, { label: "Thuế suất" }, { label: "PP tỷ lệ %", num: true }, { label: "PP tuyệt đối", num: true },
        { label: "Số thuế phải nộp (XNK, TTĐB)", num: true }, { label: "Thuế BVMT", num: true }, { label: "Thuế tài nguyên", num: true }, { label: "Thuế SDĐ", num: true }],
      colLetters: ["A", "B", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"],
      rows: [
        ...rows.map((x) => ({ cells: [formatDateVN(x.date), x.description, x.qty, z(x.absoluteRate), z(x.unitPrice), pctTxt(x.taxRate), z(x.c5), z(x.c6), z(x.c7), z(x.c8), z(x.c9), z(x.c10)] as Cell[] })),
        { cells: [null, "Tổng cộng", null, null, null, null, totals.c5, totals.c6, totals.c7, totals.c8, totals.c9, totals.c10], kind: "total" },
      ],
      notes: ["Các khoản thuế khác kê khai theo tờ khai riêng của từng sắc thuế; không cộng vào tờ khai 01/CNKD."],
      signer: SIGN,
    });
  }

  if (r.s2a || r.s2b) {
    const groups = (r.s2a ?? r.s2b)!.groups;
    const rows: DocRow[] = [
      { cells: ["C. KÊ KHAI DOANH THU VÀ TÍNH THUẾ GTGT", null, null, null, null, null], kind: "group" },
      ...groups.map((g, i) => ({ cells: [i + 1, g.name, `[${28 + i}]`, g.revenue, pct(g.vatRate), g.vat] as Cell[] })),
      { cells: [null, "Tổng cộng GTGT", "[30]", groups.reduce((a, g) => a + g.revenue, 0), null, r.vatTotal], kind: "total" },
    ];
    if (r.s2a) {
      rows.push({ cells: ["THUẾ TNCN (tỷ lệ % trên doanh thu lũy kế năm, sau trừ ngưỡng)", null, null, null, null, null], kind: "group" });
      groups.forEach((g, i) => rows.push({ cells: [i + 1, g.name, `[${31 + i}]`, Math.round(g.pitBase), pct(g.pitRate), g.pit] }));
      rows.push({ cells: [null, "Tổng cộng TNCN", "[33]", null, null, r.pitTotal], kind: "total" });
    } else {
      const s = r.s2c!;
      rows.push({ cells: ["THUẾ TNCN (phương pháp thu nhập)", null, null, null, null, null], kind: "group" });
      rows.push({ cells: [1, "Doanh thu tính thuế TNCN", "[31]", s.revenue, null, null] });
      rows.push({ cells: [2, "Chi phí hợp lý", "[32]", s.costTotal, null, null] });
      rows.push({ cells: [3, "Thu nhập tính thuế ([31] − [32])", "[33]", s.diff, pct(s.rate), null] });
      rows.push({ cells: [4, "Số thuế TNCN phải nộp", "[35]", null, null, s.pit], kind: "total" });
    }
    rows.push({ cells: [null, "TỔNG SỐ THUẾ PHẢI NỘP KỲ NÀY", null, null, null, r.taxTotal], kind: "grand" });
    docs.push({
      sheet: "01-CNKD", code: "01/CNKD", title: "TỜ KHAI THUẾ ĐỐI VỚI HỘ KINH DOANH, CÁ NHÂN KINH DOANH",
      subtitle: r.s2a ? "Thuế GTGT và TNCN theo tỷ lệ % trên doanh thu" : "GTGT theo tỷ lệ % trên doanh thu; TNCN theo thu nhập tính thuế",
      info: [["[01] Kỳ tính thuế", b.period.label], ["[02] Lần đầu", "[X]"], ["[04] Người nộp thuế", c.name], ["[05] Mã số thuế", c.taxCode], ["[06] Địa chỉ kinh doanh", c.businessLocation ?? c.address ?? ""],
        ...b.banks.map((x, i) => [`B. Tài khoản ${i + 1}`, `${x.bankName} — ${x.accountNo}`] as [string, string])],
      columns: [{ label: "STT" }, { label: "Nhóm ngành nghề / Chỉ tiêu", width: 55 }, { label: "Mã chỉ tiêu" }, { label: "Doanh thu / Số tiền", num: true }, { label: "Tỷ lệ" }, { label: "Số thuế phải nộp", num: true }],
      rows, notes: ["Bố cục mô phỏng — chưa đối chiếu mẫu gốc 01/CNKD; mã chỉ tiêu [..] là tạm đặt.", "Phụ lục kèm theo: 01-2/BK-HĐKD (nếu có)."],
      signer: "NGƯỜI NỘP THUẾ / CHỦ HỘ KINH DOANH", draft: true,
    });
  }
  return docs;
}
