import { describe, it, expect } from "vitest";
import { guessMapping, applyMapping } from "@/lib/import/bank-statement";
import { classify, type Rule } from "@/lib/bank/rules";
import { findInvoiceMatch } from "@/lib/bank/match";
import type { Cell } from "@/lib/import/sheet";

const rows: Cell[][] = [
  ["NGÂN HÀNG TMCP NGOẠI THƯƠNG VIỆT NAM"],
  ["SAO KÊ TÀI KHOẢN 0011000123456"],
  [],
  ["Ngày giao dịch", "Số tham chiếu", "Nội dung", "Ghi nợ", "Ghi có", "Số dư"],
  ["02/12/2026", "FT001", "CTY SAO MAI CK THANH TOAN TIEC", "", "60.300.000", "100.000.000"],
  ["03/12/2026", "FT002", "Phi quan ly tai khoan", "11.000", "", "99.989.000"],
  ["", "", "Cộng phát sinh", "11.000", "60.300.000", ""],
  ["05/12/2026", "FT003", "Tra tien thit Thuc Pham Sach", "99.360.000", "", "629.000"],
];

describe("đọc sao kê", () => {
  it("tự đoán dòng tiêu đề và cột", () => {
    expect(guessMapping(rows)).toEqual({ headerRow: 4, date: 0, description: 2, amountOut: 3, amountIn: 4 });
  });
  it("bỏ dòng thiếu ngày (dòng cộng) và dòng không có tiền", () => {
    const t = applyMapping(rows, guessMapping(rows)!);
    expect(t).toHaveLength(3);
    expect(t[0]).toEqual({ date: "2026-12-02", description: "CTY SAO MAI CK THANH TOAN TIEC", amountIn: 60_300_000, amountOut: 0 });
    expect(t[1]).toMatchObject({ amountIn: 0, amountOut: 11_000 });
  });
  it("cột số tiền có dấu (+/−)", () => {
    const r: Cell[][] = [["Ngày", "Diễn giải", "Số tiền"], ["01/12/2026", "Nhan tien", "+1.000.000"], ["02/12/2026", "Chuyen di", "-250.000"]];
    const t = applyMapping(r, { headerRow: 1, date: 0, description: 1, amountIn: -1, amountOut: -1, amountSigned: 2 });
    expect(t.map((x) => [x.amountIn, x.amountOut])).toEqual([[1_000_000, 0], [0, 250_000]]);
  });
});

describe("phân loại theo quy tắc", () => {
  const rules: Rule[] = [
    { customerId: null, pattern: "thanh toan|ck", direction: "in", category: "Doanh thu bán hàng", priority: 100 },
    { customerId: null, pattern: "phi", direction: "out", category: "Phí ngân hàng", priority: 100 },
    { customerId: 7, pattern: "sao mai", direction: "in", category: "Thu tiền tiệc", priority: 100 },
  ];
  it("quy tắc riêng của khách ưu tiên hơn quy tắc chung; so khớp không dấu", () => {
    expect(classify({ description: "CTY SAO MAI CK THANH TOÁN", amountIn: 1, amountOut: 0 }, rules, 7)).toBe("Thu tiền tiệc");
    expect(classify({ description: "CTY SAO MAI CK THANH TOÁN", amountIn: 1, amountOut: 0 }, rules, 8)).toBe("Doanh thu bán hàng");
  });
  it("chiều tiền phải khớp; không khớp quy tắc nào → null", () => {
    expect(classify({ description: "Phí SMS", amountIn: 0, amountOut: 11000 }, rules, 8)).toBe("Phí ngân hàng");
    expect(classify({ description: "Phí SMS", amountIn: 5, amountOut: 0 }, rules, 8)).toBeNull();
  });
});

describe("cảnh báo trùng hóa đơn", () => {
  const docs = [{ id: 1, date: "2026-11-30", total: 60_300_000, ref: "2K26HPC-105" }, { id: 2, date: "2026-12-01", total: 5_000, ref: "X-1" }];
  it("cùng số tiền, lệch ngày ≤ 3 → khớp; 4 ngày → không", () => {
    expect(findInvoiceMatch({ date: "2026-12-02", amountIn: 60_300_000 }, docs)?.id).toBe(1);
    expect(findInvoiceMatch({ date: "2026-12-04", amountIn: 60_300_000 }, docs)).toBeNull();
    expect(findInvoiceMatch({ date: "2026-11-27", amountIn: 60_300_000 }, docs)?.id).toBe(1);
  });
});
