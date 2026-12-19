import { eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import type { User } from "./auth-core";

/** null = thấy tất cả (quản trị). */
export async function visibleCustomerIds(user: User): Promise<number[] | null> {
  if (user.role === "admin") return null;
  const db = await getDb();
  const rows = await db.select({ id: s.customers.id }).from(s.customers).where(eq(s.customers.assignedUserId, user.id));
  return rows.map((r) => r.id);
}

export async function canAccessCustomer(user: User, customerId: number): Promise<boolean> {
  if (!user.active) return false;
  if (user.role === "admin") return true;
  const db = await getDb();
  const [c] = await db.select({ a: s.customers.assignedUserId }).from(s.customers).where(eq(s.customers.id, customerId));
  return !!c && c.a === user.id;
}

export async function audit(userId: number | null, action: string, entity: string, entityId: string | number | null, data?: unknown) {
  const db = await getDb();
  await db.insert(s.auditLogs).values({ userId, action, entity, entityId: entityId == null ? null : String(entityId), data: data ?? null });
}
