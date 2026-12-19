export type ParsedLine = {
  itemName: string; unit: string | null; qty: number | null; unitPrice: number | null;
  amount: number; vatRate: string | null; vatAmount: number;
};

export type ParsedInvoice = {
  templateCode: string; series: string; number: string; date: string | null;
  sellerName: string; sellerTaxCode: string; sellerAddress: string;
  buyerName: string; buyerTaxCode: string;
  description: string;
  subtotal: number; vat: number; total: number;
  lines: ParsedLine[];
  /** gợi ý từ file: sale/purchase/other, null nếu file không ghi */
  kindHint: "sale" | "purchase" | "other" | null;
  industryGroup: string | null; costCategory: string | null;
  payment: string | null; // TM | mã tài khoản ngân hàng | Không
  errors: string[];
};

export const emptyInvoice = (): ParsedInvoice => ({
  templateCode: "", series: "", number: "", date: null, sellerName: "", sellerTaxCode: "", sellerAddress: "",
  buyerName: "", buyerTaxCode: "", description: "", subtotal: 0, vat: 0, total: 0, lines: [],
  kindHint: null, industryGroup: null, costCategory: null, payment: null, errors: [],
});

export function validateInvoice(inv: ParsedInvoice): string[] {
  const e: string[] = [];
  if (!inv.date) e.push("Ngày không hợp lệ");
  if (inv.kindHint !== "other" && !inv.number) e.push("Thiếu số hóa đơn");
  if (!inv.total && !inv.subtotal) e.push("Thiếu số tiền");
  if (inv.subtotal + inv.vat !== inv.total && inv.total && inv.subtotal) e.push("Tiền hàng + thuế ≠ tổng thanh toán");
  if (inv.lines.length) {
    const sum = inv.lines.reduce((a, l) => a + l.amount, 0);
    if (Math.abs(sum - inv.subtotal) > 1) e.push(`Tổng dòng hàng (${sum.toLocaleString("vi-VN")}) ≠ tiền hàng`);
  }
  return e;
}
