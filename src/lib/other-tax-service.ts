import { and, eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import type { User } from "@/lib/auth-core";
import { audit } from "@/lib/access";
import { assertPeriodWritable } from "@/lib/periods-service";
import type { OtherTaxEntry } from "@/lib/tax/s3a";

const KINDS = ["ttdb", "bvmt", "tai_nguyen", "su_dung_dat"];

export async function addOtherTax(user: User, customerId: number, e: OtherTaxEntry) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date)) throw new Error("Ngày không hợp lệ.");
  if (!e.description.trim()) throw new Error("Chưa nhập diễn giải.");
  if (!KINDS.includes(e.kind)) throw new Error("Loại thuế không hợp lệ.");
  if ([e.qty, e.absoluteRate, e.unitPrice, e.taxRate].some((n) => !Number.isFinite(n) || n < 0)) throw new Error("Số liệu không hợp lệ.");
  if (e.taxRate > 1) throw new Error("Thuế suất phải ≤ 100%.");
  await assertPeriodWritable(customerId, e.date);
  const db = await getDb();
  const [row] = await db.insert(s.otherTaxEntries).values({ customerId, ...e, description: e.description.trim(), createdBy: user.id }).returning();
  await audit(user.id, "add_other_tax", "other_tax", row.id, e);
  return row;
}

export async function deleteOtherTax(user: User, customerId: number, id: number) {
  const db = await getDb();
  const [row] = await db.select().from(s.otherTaxEntries).where(and(eq(s.otherTaxEntries.id, id), eq(s.otherTaxEntries.customerId, customerId)));
  if (!row) return;
  await assertPeriodWritable(customerId, row.date);
  await db.delete(s.otherTaxEntries).where(eq(s.otherTaxEntries.id, id));
  await audit(user.id, "delete_other_tax", "other_tax", id, row);
}
