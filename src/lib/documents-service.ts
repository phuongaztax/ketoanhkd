import { and, eq, sql } from "drizzle-orm";
import { getTaxParams } from "@/lib/ledger-service";
import { getDb, schema as s } from "@/db";
import type { ParsedInvoice } from "@/lib/import/types";
import { assertPeriodWritable, PeriodLockedError } from "@/lib/periods-service";
import { audit } from "@/lib/access";
import type { User } from "@/lib/auth-core";
import { normalizeText } from "@/lib/import/vn";

export type DocKind = "sale" | "purchase" | "other";
export type DocSource = "excel" | "xml" | "pdf" | "manual";

export type DocInput = Omit<ParsedInvoice, "kindHint" | "payment" | "errors" | "date" | "lines"> & {
  kind: DocKind;
  direction: "revenue" | "expense";
  date: string;
  paymentMethod: string;
  source: DocSource;
  lines: (ParsedInvoice["lines"][number] & { inventoryItemId?: number | null })[];
};

/** Ký hiệu: bỏ khoảng trắng, viết hoa. Số: bỏ số 0 đầu (PDF in "00000125", XML ghi "125"). */
export const normSeries = (v: string) => (v ?? "").trim().toUpperCase();
export const normNumber = (v: string) => (v ?? "").trim().replace(/^0+(?=\d)/, "");

/** Chuẩn hóa hóa đơn đã đọc thành chứng từ của khách: xác định bán ra/mua vào, phương thức thanh toán. */
export async function toDocInput(customerId: number, inv: ParsedInvoice, opts: { defaultKind: DocKind; source: DocSource }): Promise<DocInput> {
  const db = await getDb();
  const [c] = await db.select().from(s.customers).where(eq(s.customers.id, customerId));
  const banks = await db.select().from(s.bankAccounts).where(eq(s.bankAccounts.customerId, customerId));
  if (!inv.date) throw new Error(`Hóa đơn ${inv.series}-${inv.number}: ngày không hợp lệ`);
  const kind: DocKind = inv.kindHint
    ?? (inv.sellerTaxCode && inv.sellerTaxCode === c.taxCode ? "sale" : inv.buyerTaxCode && inv.buyerTaxCode === c.taxCode ? "purchase" : opts.defaultKind);
  const direction = kind === "sale" ? "revenue" : kind === "purchase" ? "expense" : inv.industryGroup && !inv.costCategory ? "revenue" : "expense";
  const pay = normalizeText(inv.payment ?? "");
  let paymentMethod = "none";
  if (pay === "tm" || pay === "tien mat") paymentMethod = "cash";
  else if (pay.startsWith("bank:")) paymentMethod = pay;
  else if (pay && pay !== "khong") {
    const b = banks.find((x) => normalizeText(x.code) === pay);
    if (!b) throw new Error(`Hóa đơn ${inv.series}-${inv.number}: không có tài khoản ngân hàng mã "${inv.payment}" của khách này`);
    paymentMethod = `bank:${b.id}`;
  }
  const params = await getTaxParams(inv.date);
  const ref = `${inv.series}-${inv.number}`;
  let industryGroup: string | null = null;
  if (direction === "revenue") {
    industryGroup = (inv.industryGroup || "").trim().toUpperCase() || c.industryGroups[0] || null;
    if (industryGroup && !params.groups.some((g) => g.code === industryGroup)) throw new Error(`Hóa đơn ${ref}: nhóm ngành "${inv.industryGroup}" không có trong tham số thuế (${params.groups.map((g) => g.code).join(", ")})`);
  }
  let costCategory: string | null = null;
  if (direction === "expense" && inv.costCategory?.trim()) {
    const code = inv.costCategory.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!params.costCategories.some((k) => k.code === code)) throw new Error(`Hóa đơn ${ref}: khoản mục chi phí "${inv.costCategory}" không hợp lệ (dùng ${params.costCategories.map((k) => k.code).join(", ")})`);
    costCategory = code;
  }
  const { kindHint: _k, payment: _p, errors: _e, ...rest } = inv;
  return {
    ...rest, kind, direction, date: inv.date, paymentMethod, source: opts.source,
    series: normSeries(inv.series), number: normNumber(inv.number),
    sellerTaxCode: kind === "sale" ? inv.sellerTaxCode || c.taxCode : inv.sellerTaxCode,
    sellerName: kind === "sale" ? inv.sellerName || c.name : inv.sellerName,
    industryGroup, costCategory,
  };
}

export async function findDuplicate(customerId: number, d: Pick<DocInput, "kind" | "sellerTaxCode" | "series" | "number">, excludeId?: number) {
  if (d.kind === "other") return null;
  const db = await getDb();
  const [dup] = await db.select({ id: s.documents.id }).from(s.documents).where(and(
    eq(s.documents.customerId, customerId), eq(s.documents.kind, d.kind), eq(s.documents.sellerTaxCode, d.sellerTaxCode),
    sql`upper(trim(${s.documents.series})) = ${normSeries(d.series)}`,
    sql`ltrim(trim(${s.documents.number}), '0') = ${normNumber(d.number).replace(/^0+/, "")}`,
  ));
  return dup && dup.id !== excludeId ? dup.id : null;
}

/** Lưu nhiều chứng từ; bỏ qua (và báo) chứng từ trùng hoặc thuộc kỳ đã khóa. */
export async function saveDocuments(user: User, customerId: number, docs: DocInput[]) {
  const db = await getDb();
  const result = { saved: 0, duplicates: [] as string[], errors: [] as string[] };
  for (const d of docs) {
    const ref = [d.series, d.number].filter(Boolean).join("-") || d.description;
    try {
      await assertPeriodWritable(customerId, d.date);
      if (await findDuplicate(customerId, d)) { result.duplicates.push(ref); continue; }
      const [doc] = await db.insert(s.documents).values({
        customerId, kind: d.kind, direction: d.direction, templateCode: d.templateCode || null, series: d.series, number: d.number,
        date: d.date, sellerName: d.sellerName || null, sellerTaxCode: d.sellerTaxCode, sellerAddress: d.sellerAddress || null,
        buyerName: d.buyerName || null, buyerTaxCode: d.buyerTaxCode || null, description: d.description,
        industryGroup: d.industryGroup, costCategory: d.costCategory,
        subtotal: d.subtotal, vat: d.vat, total: d.total, paymentMethod: d.paymentMethod, source: d.source, createdBy: user.id,
      }).returning();
      if (d.lines.length) {
        await db.insert(s.documentLines).values(d.lines.map((l) => ({
          documentId: doc.id, itemName: l.itemName || "(không tên)", unit: l.unit, qty: l.qty, unitPrice: l.unitPrice,
          amount: l.amount, vatRate: l.vatRate, vatAmount: l.vatAmount, inventoryItemId: l.inventoryItemId ?? null,
        })));
      }
      result.saved++;
    } catch (e) {
      result.errors.push(`${ref}: ${e instanceof PeriodLockedError ? e.message : e instanceof Error ? e.message : String(e)}`);
    }
  }
  if (result.saved) await audit(user.id, "import_documents", "customer", customerId, { saved: result.saved, source: docs[0]?.source });
  return result;
}

/** Sửa một chứng từ (thay toàn bộ dòng hàng). Kiểm tra khóa kỳ cho cả ngày cũ và ngày mới. */
export async function updateDocument(user: User, customerId: number, docId: number, d: DocInput) {
  const db = await getDb();
  const [old] = await db.select().from(s.documents).where(and(eq(s.documents.id, docId), eq(s.documents.customerId, customerId)));
  if (!old) throw new Error("Không tìm thấy chứng từ");
  await assertPeriodWritable(customerId, old.date);
  await assertPeriodWritable(customerId, d.date);
  if (await findDuplicate(customerId, d, docId)) throw new Error("Trùng số hóa đơn với chứng từ khác");
  await db.update(s.documents).set({
    kind: d.kind, direction: d.direction, templateCode: d.templateCode || null, series: d.series, number: d.number, date: d.date,
    sellerName: d.sellerName || null, sellerTaxCode: d.sellerTaxCode, sellerAddress: d.sellerAddress || null,
    buyerName: d.buyerName || null, buyerTaxCode: d.buyerTaxCode || null, description: d.description,
    industryGroup: d.industryGroup, costCategory: d.costCategory, subtotal: d.subtotal, vat: d.vat, total: d.total, paymentMethod: d.paymentMethod,
  }).where(eq(s.documents.id, docId));
  await db.delete(s.documentLines).where(eq(s.documentLines.documentId, docId));
  if (d.lines.length) {
    await db.insert(s.documentLines).values(d.lines.map((l) => ({
      documentId: docId, itemName: l.itemName || "(không tên)", unit: l.unit, qty: l.qty, unitPrice: l.unitPrice,
      amount: l.amount, vatRate: l.vatRate, vatAmount: l.vatAmount, inventoryItemId: l.inventoryItemId ?? null,
    })));
  }
  await audit(user.id, "update_document", "document", docId);
}

export async function deleteDocument(user: User, customerId: number, docId: number) {
  const db = await getDb();
  const [old] = await db.select().from(s.documents).where(and(eq(s.documents.id, docId), eq(s.documents.customerId, customerId)));
  if (!old) return;
  await assertPeriodWritable(customerId, old.date);
  await db.delete(s.documents).where(eq(s.documents.id, docId));
  await audit(user.id, "delete_document", "document", docId, { ref: `${old.series}-${old.number}`, total: old.total });
}
