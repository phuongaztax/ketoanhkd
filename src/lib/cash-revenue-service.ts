import { and, asc, eq, gte, lte } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import type { User } from "@/lib/auth-core";
import { saveDocuments, type DocInput } from "@/lib/documents-service";

export const CASH_REVENUE_DEFAULT_DESC = "Doanh thu bán hàng thu tiền mặt";

export type CashRevenueRow = { date: string; description: string; industryGroup: string | null; amount: number };

/**
 * Ghi các khoản doanh thu thu tiền mặt không có hóa đơn (bán lẻ hằng ngày...).
 * Mỗi dòng thành một chứng từ khác: hướng doanh thu, thanh toán tiền mặt → vào sổ doanh thu (S1a/S2a/S2b) và sổ tiền mặt (S2e).
 */
export async function saveCashRevenue(user: User, customerId: number, rows: CashRevenueRow[]) {
  const db = await getDb();
  const [c] = await db.select().from(s.customers).where(eq(s.customers.id, customerId));
  if (!c) throw new Error("Không tìm thấy khách hàng");
  const errors: string[] = [];
  const failed: number[] = [];
  const docs: { i: number; doc: DocInput }[] = [];
  const fail = (i: number, msg: string) => { failed.push(i); errors.push(`Dòng ${i + 1}: ${msg}`); };
  rows.forEach((r, i) => {
    const group = (r.industryGroup || "").trim().toUpperCase() || c.industryGroups[0] || null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date ?? "")) return fail(i, "chưa nhập ngày.");
    if (!Number.isInteger(r.amount) || r.amount <= 0) return fail(i, "số tiền phải là số nguyên dương.");
    if (!group || !c.industryGroups.includes(group)) return fail(i, `nhóm ngành ${group ?? "(trống)"} không thuộc ngành nghề đã đăng ký của khách (${c.industryGroups.join(", ")}).`);
    docs.push({ i, doc: {
      kind: "other", direction: "revenue", date: r.date, paymentMethod: "cash", source: "manual",
      templateCode: "", series: "", number: "", sellerName: c.name, sellerTaxCode: c.taxCode, sellerAddress: "",
      buyerName: "", buyerTaxCode: "", description: r.description?.trim() || CASH_REVENUE_DEFAULT_DESC,
      industryGroup: group, costCategory: null, subtotal: r.amount, vat: 0, total: r.amount, lines: [],
    } });
  });
  let saved = 0;
  for (const { i, doc } of docs) {
    const res = await saveDocuments(user, customerId, [doc]);
    if (res.saved) saved++;
    else fail(i, (res.errors[0] ?? "không lưu được.").replace(/^[^:]*: /, ""));
  }
  failed.sort((a, b) => a - b);
  return { saved, errors: failed.map((i) => errors.find((e) => e.startsWith(`Dòng ${i + 1}:`))!), failed };
}

/** Các khoản doanh thu tiền mặt (chứng từ khác, doanh thu, tiền mặt) trong khoảng ngày. */
export async function listCashRevenue(customerId: number, from: string, to: string) {
  const db = await getDb();
  const rows = await db.select().from(s.documents).where(and(
    eq(s.documents.customerId, customerId), eq(s.documents.kind, "other"), eq(s.documents.direction, "revenue"),
    eq(s.documents.paymentMethod, "cash"), gte(s.documents.date, from), lte(s.documents.date, to),
  )).orderBy(asc(s.documents.date), asc(s.documents.id));
  return rows.map((d) => ({ id: d.id, date: d.date, description: d.description, industryGroup: d.industryGroup, amount: d.total }));
}
