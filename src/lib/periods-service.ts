import { and, eq, gte, lte } from "drizzle-orm";
import { getDb, schema as s, type PeriodStatus } from "@/db";
import { parseKey, periodOfDate, addDays, filingDeadline, type PeriodRange } from "@/lib/tax/periods";
import { audit } from "@/lib/access";
import type { User } from "@/lib/auth-core";

export class PeriodLockedError extends Error {
  constructor(public periodKey: string) {
    super(`Kỳ ${periodKey} đã "Đã xong" và bị khóa. Quản trị cần mở lại kỳ trước khi sửa.`);
  }
}

export type Period = typeof s.periods.$inferSelect;

export async function ensurePeriod(customerId: number, key: string): Promise<Period> {
  const db = await getDb();
  const r: PeriodRange = parseKey(key);
  const [found] = await db.select().from(s.periods).where(and(eq(s.periods.customerId, customerId), eq(s.periods.key, r.key)));
  if (found) return found;
  const [created] = await db.insert(s.periods).values({ customerId, key: r.key, start: r.start, end: r.end }).onConflictDoNothing().returning();
  if (created) return created;
  return (await db.select().from(s.periods).where(and(eq(s.periods.customerId, customerId), eq(s.periods.key, r.key))))[0];
}

/** Ném PeriodLockedError nếu ngày `date` thuộc một kỳ "Đã xong" của khách. */
export async function assertPeriodWritable(customerId: number, date: string): Promise<void> {
  const db = await getDb();
  const [locked] = await db.select().from(s.periods).where(and(
    eq(s.periods.customerId, customerId), eq(s.periods.status, "da_xong"), lte(s.periods.start, date), gte(s.periods.end, date),
  )).limit(1);
  if (locked) throw new PeriodLockedError(locked.key);
}

export async function isReceived(customerId: number, quarterKey: string): Promise<boolean> {
  const db = await getDb();
  const [r] = await db.select().from(s.docReceipts).where(and(eq(s.docReceipts.customerId, customerId), eq(s.docReceipts.quarterKey, quarterKey)));
  return !!r;
}

export async function markReceived(user: User, customerId: number, quarterKey: string, received: boolean) {
  const db = await getDb();
  if (received) {
    await db.insert(s.docReceipts).values({ customerId, quarterKey, receivedBy: user.id }).onConflictDoNothing();
  } else {
    await db.delete(s.docReceipts).where(and(eq(s.docReceipts.customerId, customerId), eq(s.docReceipts.quarterKey, quarterKey)));
  }
  await audit(user.id, received ? "mark_received" : "unmark_received", "customer", customerId, { quarterKey });
}

const ORDER: Record<PeriodStatus, number> = { chua_nhan: 0, da_nhan: 1, dang_lam: 2, da_xong: 3 };

export async function setPeriodStatus(user: User, periodId: number, status: PeriodStatus, reason?: string) {
  const db = await getDb();
  const [p] = await db.select().from(s.periods).where(eq(s.periods.id, periodId));
  if (!p) throw new Error("Không tìm thấy kỳ");
  if (status === "da_xong" && p.status !== "da_xong" && user.role !== "admin") throw new Error("Chỉ quản trị được khóa sổ (chuyển kỳ sang \"Đã xong\").");
  if (p.status === "da_xong" && status !== "da_xong") {
    if (user.role !== "admin") throw new Error("Chỉ quản trị được mở lại kỳ đã xong.");
    if (!reason?.trim()) throw new Error("Phải ghi lý do khi mở lại kỳ đã xong.");
    await audit(user.id, "reopen_period", "period", p.id, { key: p.key, reason, to: status });
  }
  await db.update(s.periods).set({ status, statusChangedBy: user.id, statusChangedAt: new Date() }).where(eq(s.periods.id, periodId));
  await audit(user.id, "set_period_status", "period", p.id, { key: p.key, from: p.status, to: status });
  // Khách khai quý: trạng thái kỳ từ "Đã nhận" trở lên = đã nhận chứng từ quý đó
  if (/^\d{4}-Q\d$/.test(p.key)) {
    if (ORDER[status] >= 1) await db.insert(s.docReceipts).values({ customerId: p.customerId, quarterKey: p.key, receivedBy: user.id }).onConflictDoNothing();
    else await db.delete(s.docReceipts).where(and(eq(s.docReceipts.customerId, p.customerId), eq(s.docReceipts.quarterKey, p.key)));
  }
}

export type PeriodRef = { customerId: number; periodKey: string };

async function resolvePeriods(items: PeriodRef[]): Promise<Period[]> {
  const db = await getDb();
  const out: Period[] = [];
  for (const it of items) {
    const [c] = await db.select().from(s.customers).where(eq(s.customers.id, it.customerId));
    if (!c) throw new Error("Không tìm thấy khách hàng.");
    const r = parseKey(it.periodKey);
    if (periodOfDate(c.filingFrequency, r.start).key !== r.key) throw new Error(`Kỳ ${r.label} không khớp kỳ khai của ${c.name}.`);
    out.push(await ensurePeriod(c.id, r.key));
  }
  return out;
}

/** Khóa sổ hàng loạt (chuyển sang "Đã xong"). Trả về số kỳ vừa khóa (bỏ qua kỳ đã khóa sẵn). */
export async function lockPeriods(user: User, items: PeriodRef[]): Promise<number> {
  if (user.role !== "admin") throw new Error("Chỉ quản trị được khóa sổ.");
  let n = 0;
  for (const p of await resolvePeriods(items)) {
    if (p.status === "da_xong") continue;
    await setPeriodStatus(user, p.id, "da_xong");
    n++;
  }
  return n;
}

/** Mở lại hàng loạt các kỳ đã khóa về "Đang làm"; bắt buộc lý do. Trả về số kỳ đã mở. */
export async function reopenPeriods(user: User, items: PeriodRef[], reason: string): Promise<number> {
  if (user.role !== "admin") throw new Error("Chỉ quản trị được mở lại kỳ đã khóa.");
  if (!reason.trim()) throw new Error("Phải ghi lý do khi mở lại kỳ đã xong.");
  let n = 0;
  for (const p of await resolvePeriods(items)) {
    if (p.status !== "da_xong") continue;
    await setPeriodStatus(user, p.id, "dang_lam", reason);
    n++;
  }
  return n;
}

/** Kỳ đang làm: kỳ vừa kết thúc nếu còn trong hạn nộp, ngược lại kỳ chứa ngày hôm nay. */
export function currentFilingPeriod(freq: "month" | "quarter" | "year", today: string): PeriodRange {
  const cur = periodOfDate(freq, today);
  const prev = periodOfDate(freq, addDays(cur.start, -1));
  return filingDeadline(prev) >= today ? prev : cur;
}
