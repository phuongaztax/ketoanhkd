import { daysBetween } from "@/lib/tax/periods";

/** Hóa đơn bán ra có cùng số tiền và ngày lệch không quá 3 ngày với giao dịch tiền vào. */
export function findInvoiceMatch<T extends { date: string; total: number }>(t: { date: string; amountIn: number }, saleDocs: T[]): T | null {
  return saleDocs.find((d) => d.total === t.amountIn && Math.abs(daysBetween(d.date, t.date)) <= 3) ?? null;
}
