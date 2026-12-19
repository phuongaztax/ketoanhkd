import { and, eq, gte, lte, inArray, asc, isNull, or } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import type { ColumnMapping } from "@/db/schema";
import type { ParsedTxn } from "@/lib/import/bank-statement";
import { classify, type Rule } from "./rules";
import { findInvoiceMatch } from "./match";
import { assertPeriodWritable, PeriodLockedError } from "@/lib/periods-service";
import { normalizeText } from "@/lib/import/vn";
import { audit } from "@/lib/access";
import type { User } from "@/lib/auth-core";

async function rulesFor(customerId: number): Promise<Rule[]> {
  const db = await getDb();
  return db.select().from(s.categoryRules).where(or(isNull(s.categoryRules.customerId), eq(s.categoryRules.customerId, customerId)));
}

export async function importStatement(user: User, customerId: number, bankAccountId: number, fileName: string, txns: ParsedTxn[], mapping: ColumnMapping | null, bankName?: string) {
  const db = await getDb();
  const [acc] = await db.select().from(s.bankAccounts).where(and(eq(s.bankAccounts.id, bankAccountId), eq(s.bankAccounts.customerId, customerId)));
  if (!acc) throw new Error("Tài khoản ngân hàng không thuộc khách này");
  const rules = await rulesFor(customerId);
  const ok: ParsedTxn[] = [];
  let skippedLocked = 0;
  for (const t of txns) {
    try { await assertPeriodWritable(customerId, t.date); ok.push(t); }
    catch (e) { if (e instanceof PeriodLockedError) skippedLocked++; else throw e; }
  }
  // Chống nhập lại: mỗi khóa (ngày, tiền vào, tiền ra, nội dung) chỉ thêm phần vượt quá số đã có trên tài khoản.
  const key = (t: { date: string; amountIn: number; amountOut: number; description: string }) => `${t.date}|${t.amountIn}|${t.amountOut}|${normalizeText(t.description).replace(/\s+/g, " ").trim()}`;
  const existing = new Map<string, number>();
  if (ok.length) {
    const dates0 = ok.map((t) => t.date).sort();
    const have = await db.select().from(s.bankTransactions).where(and(
      eq(s.bankTransactions.bankAccountId, bankAccountId), gte(s.bankTransactions.date, dates0[0]), lte(s.bankTransactions.date, dates0.at(-1)!),
    ));
    for (const h of have) existing.set(key(h), (existing.get(key(h)) ?? 0) + 1);
  }
  const fresh: ParsedTxn[] = [];
  let skippedDuplicate = 0;
  for (const t of ok) {
    const k = key(t), n = existing.get(k) ?? 0;
    if (n > 0) { existing.set(k, n - 1); skippedDuplicate++; } else fresh.push(t);
  }
  ok.length = 0; ok.push(...fresh);
  if (!ok.length) return { inserted: 0, skippedLocked, skippedDuplicate, statementId: null };
  const dates = ok.map((t) => t.date).sort();
  const [st] = await db.insert(s.bankStatements).values({ customerId, bankAccountId, fileName, fromDate: dates[0], toDate: dates.at(-1), uploadedBy: user.id }).returning();
  await db.insert(s.bankTransactions).values(ok.map((t) => ({
    statementId: st.id, customerId, bankAccountId, date: t.date, description: t.description, amountIn: t.amountIn, amountOut: t.amountOut,
    category: classify(t, rules, customerId),
  })));
  if (mapping) {
    const key = bankName || acc.bankName;
    await db.insert(s.bankMappings).values({ customerId, bankName: key, mapping })
      .onConflictDoUpdate({ target: [s.bankMappings.customerId, s.bankMappings.bankName], set: { mapping } });
  }
  await audit(user.id, "import_statement", "customer", customerId, { fileName, count: ok.length });
  return { inserted: ok.length, skippedLocked, skippedDuplicate, statementId: st.id };
}

export async function listTransactions(customerId: number, from: string, to: string) {
  const db = await getDb();
  return db.select().from(s.bankTransactions)
    .where(and(eq(s.bankTransactions.customerId, customerId), gte(s.bankTransactions.date, from), lte(s.bankTransactions.date, to)))
    .orderBy(asc(s.bankTransactions.date), asc(s.bankTransactions.id));
}

async function ownTxns(customerId: number, ids: number[]) {
  if (!ids.length) return [];
  const db = await getDb();
  const rows = await db.select().from(s.bankTransactions).where(and(eq(s.bankTransactions.customerId, customerId), inArray(s.bankTransactions.id, ids)));
  for (const r of rows) await assertPeriodWritable(customerId, r.date);
  return rows;
}

export async function approveTransactions(user: User, customerId: number, ids: number[], approved: boolean) {
  const db = await getDb();
  const rows = await ownTxns(customerId, ids);
  if (!rows.length) return;
  await db.update(s.bankTransactions).set({ approved }).where(inArray(s.bankTransactions.id, rows.map((r) => r.id)));
  await audit(user.id, approved ? "approve_txns" : "unapprove_txns", "customer", customerId, { ids });
}

export async function setCategory(user: User, customerId: number, ids: number[], category: string | null) {
  const db = await getDb();
  const rows = await ownTxns(customerId, ids);
  if (!rows.length) return;
  await db.update(s.bankTransactions).set({ category }).where(inArray(s.bankTransactions.id, rows.map((r) => r.id)));
  void user;
}

/**
 * Bật/tắt "Đưa vào sổ doanh thu". Khi bật mà giao dịch khớp một hóa đơn bán ra (cùng số tiền, ngày ±3)
 * thì không lưu, trả về danh sách khớp để người dùng xác nhận (confirmed = true để lưu).
 */
export async function setRevenueFlag(user: User, customerId: number, ids: number[], include: boolean, industryGroup: string | null, confirmed: boolean) {
  const db = await getDb();
  const rows = (await ownTxns(customerId, ids)).filter((r) => !include || r.amountIn > 0);
  if (include && !confirmed) {
    const sales = await db.select().from(s.documents).where(and(eq(s.documents.customerId, customerId), eq(s.documents.direction, "revenue")));
    const docs = sales.map((d) => ({ id: d.id, date: d.date, total: d.total, ref: [d.series, d.number].filter(Boolean).join("-") || d.description }));
    const matches: string[] = [];
    for (const r of rows) {
      const m = findInvoiceMatch(r, docs);
      if (m) matches.push(`${r.date.split("-").reverse().join("/")} ${r.amountIn.toLocaleString("vi-VN")}đ ↔ hóa đơn ${m.ref} ngày ${m.date.split("-").reverse().join("/")}`);
    }
    if (matches.length) return { needsConfirm: true, matches };
  }
  if (rows.length) {
    await db.update(s.bankTransactions).set({ includeInRevenue: include, industryGroup: include ? industryGroup : null })
      .where(inArray(s.bankTransactions.id, rows.map((r) => r.id)));
    await audit(user.id, include ? "txn_include_revenue" : "txn_exclude_revenue", "customer", customerId, { ids: rows.map((r) => r.id), confirmed });
  }
  return { needsConfirm: false, matches: [] as string[] };
}

export async function deleteStatement(user: User, customerId: number, statementId: number) {
  const db = await getDb();
  const txns = await db.select().from(s.bankTransactions).where(and(eq(s.bankTransactions.statementId, statementId), eq(s.bankTransactions.customerId, customerId)));
  for (const t of txns) await assertPeriodWritable(customerId, t.date);
  await db.delete(s.bankStatements).where(and(eq(s.bankStatements.id, statementId), eq(s.bankStatements.customerId, customerId)));
  await audit(user.id, "delete_statement", "customer", customerId, { statementId });
}
