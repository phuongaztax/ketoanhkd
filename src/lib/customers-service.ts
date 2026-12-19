import { and, eq, inArray } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { visibleCustomerIds } from "@/lib/access";
import type { User } from "@/lib/auth-core";
import { currentFilingPeriod } from "@/lib/periods-service";
import { filingDeadline, daysBetween, todayVN, parseKey, periodOfDate } from "@/lib/tax/periods";

export type CustomerRow = {
  id: number; code: string; name: string; taxCode: string; taxMethod: string; filingFrequency: string;
  assignedName: string | null; assignedUserId: number | null; active: boolean;
  periodKey: string; periodLabel: string; deadline: string; daysLeft: number; status: string;
  quarterKey: string; received: boolean; remindersEnabled: boolean;
};

/** quarterKey (VD 2026-Q3): xem trạng thái của kỳ khai chứa ngày cuối quý đó; bỏ trống = kỳ đang làm. */
export async function listCustomers(user: User, today = todayVN(), quarterKey?: string): Promise<CustomerRow[]> {
  let chosen: ReturnType<typeof parseKey> | null = null;
  if (quarterKey) { try { chosen = parseKey(quarterKey); } catch { chosen = null; } }
  const db = await getDb();
  const ids = await visibleCustomerIds(user);
  if (ids && ids.length === 0) return [];
  const rows = await db.select({ c: s.customers, u: s.users }).from(s.customers)
    .leftJoin(s.users, eq(s.users.id, s.customers.assignedUserId))
    .where(ids ? inArray(s.customers.id, ids) : undefined)
    .orderBy(s.customers.code);
  const quarter = chosen ?? currentFilingPeriod("quarter", today);
  const periods = await db.select().from(s.periods);
  const receipts = await db.select().from(s.docReceipts).where(eq(s.docReceipts.quarterKey, quarter.key));
  return rows.map(({ c, u }) => {
    const p = chosen ? periodOfDate(c.filingFrequency, chosen.end) : currentFilingPeriod(c.filingFrequency, today);
    const deadline = filingDeadline(p);
    const stored = periods.find((x) => x.customerId === c.id && x.key === p.key);
    return {
      id: c.id, code: c.code, name: c.name, taxCode: c.taxCode, taxMethod: c.taxMethod, filingFrequency: c.filingFrequency,
      assignedName: u?.name ?? null, assignedUserId: c.assignedUserId, active: c.active,
      periodKey: p.key, periodLabel: p.label, deadline, daysLeft: daysBetween(today, deadline),
      status: stored?.status ?? "chua_nhan",
      quarterKey: quarter.key, received: receipts.some((r) => r.customerId === c.id), remindersEnabled: c.remindersEnabled,
    };
  });
}

export async function getCustomer(id: number) {
  const db = await getDb();
  const [c] = await db.select().from(s.customers).where(eq(s.customers.id, id));
  return c ?? null;
}

export async function listStaff() {
  const db = await getDb();
  return db.select({ id: s.users.id, name: s.users.name, role: s.users.role, active: s.users.active }).from(s.users).where(and(eq(s.users.active, true))).orderBy(s.users.name);
}
