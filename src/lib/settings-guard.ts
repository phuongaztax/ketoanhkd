import { and, eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db";

type Customer = typeof s.customers.$inferSelect;

/** Kỳ "Đã xong" đầu tiên của khách (nếu có). */
async function lockedPeriod(customerId: number) {
  const db = await getDb();
  const [p] = await db.select().from(s.periods).where(and(eq(s.periods.customerId, customerId), eq(s.periods.status, "da_xong"))).limit(1);
  return p ?? null;
}

const sameSet = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join() === [...b].sort().join();
const sameObj = (a: unknown, b: unknown) => JSON.stringify(Object.entries((a ?? {}) as object).sort()) === JSON.stringify(Object.entries((b ?? {}) as object).sort());

/**
 * Các thông số làm thay đổi số liệu sổ (phương pháp thuế, kỳ khai, nhóm ngành, số dư/doanh thu đầu kỳ…)
 * không được đổi khi khách đã có kỳ "Đã xong" — quản trị phải mở lại kỳ trước (đặc tả mục 4.3).
 */
export async function guardCustomerSettings(customerId: number, before: Customer, after: Partial<Customer>): Promise<void> {
  const changed: string[] = [];
  const cmp = <K extends keyof Customer>(k: K, label: string, eqFn: (a: Customer[K], b: Customer[K]) => boolean = (a, b) => a === b) => {
    if (k in after && !eqFn(before[k], after[k] as Customer[K])) changed.push(label);
  };
  cmp("taxMethod", "phương pháp thuế");
  cmp("revenueGroup", "nhóm hộ");
  cmp("filingFrequency", "kỳ khai");
  cmp("industryGroups", "nhóm ngành", (a, b) => sameSet(a, b));
  cmp("expectedAnnualRevenue", "doanh thu dự kiến năm");
  cmp("openingDate", "ngày số dư đầu kỳ");
  cmp("openingCash", "tiền mặt đầu kỳ");
  cmp("openingRevenueByGroup", "doanh thu đã kê khai trước", sameObj);
  if (!changed.length) return;
  const p = await lockedPeriod(customerId);
  if (p) throw new Error(`Không đổi được ${changed.join(", ")}: kỳ ${p.key} đã khóa (Đã xong) và số liệu của kỳ đó sẽ bị thay đổi. Nhờ quản trị mở lại kỳ trước.`);
}

/** Thêm/xóa tài khoản ngân hàng có số dư, mặt hàng có tồn đầu kỳ… */
export async function guardOpeningChange(customerId: number): Promise<void> {
  const p = await lockedPeriod(customerId);
  if (p) throw new Error(`Kỳ ${p.key} đã khóa (Đã xong): thay đổi số dư/tồn đầu kỳ sẽ làm đổi số liệu kỳ đó. Nhờ quản trị mở lại kỳ trước.`);
}
