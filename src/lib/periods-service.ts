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

/** Kỳ đang làm: kỳ vừa kết thúc nếu còn trong hạn nộp, ngược lại kỳ chứa ngày hôm nay. */
export function currentFilingPeriod(freq: "month" | "quarter" | "year", today: string): PeriodRange {
  const cur = periodOfDate(freq, today);
  const prev = periodOfDate(freq, addDays(cur.start, -1));
  return filingDeadline(prev) >= today ? prev : cur;
}
