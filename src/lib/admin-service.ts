import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema as s } from "@/db";
import { hashPassword, type User } from "@/lib/auth-core";
import { audit } from "@/lib/access";
import type { TaxParams } from "@/lib/tax/types";

function assertAdmin(u: User) {
  if (u.role !== "admin") throw new Error("Chỉ quản trị được thực hiện.");
}
function checkPassword(p: string) {
  if (p.length < 8) throw new Error("Mật khẩu tối thiểu 8 ký tự.");
}

export type StaffInput = { email: string; name: string; phone: string; role: "admin" | "staff"; password: string };

export async function createStaff(admin: User, input: StaffInput) {
  assertAdmin(admin);
  const email = input.email.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("Email không hợp lệ.");
  if (!input.name.trim()) throw new Error("Chưa nhập họ tên.");
  checkPassword(input.password);
  const db = await getDb();
  const [dup] = await db.select().from(s.users).where(sql`lower(${s.users.email}) = ${email}`);
  if (dup) throw new Error("Email đã tồn tại.");
  const [u] = await db.insert(s.users).values({ email, name: input.name.trim(), phone: input.phone.trim() || null, role: input.role, passwordHash: hashPassword(input.password) }).returning();
  await audit(admin.id, "create_user", "user", u.id, { email });
  return u;
}

export async function updateStaff(admin: User, userId: number, input: { name: string; phone: string; role: "admin" | "staff" }) {
  assertAdmin(admin);
  if (userId === admin.id && input.role !== "admin") throw new Error("Không thể tự bỏ quyền quản trị của chính mình.");
  const db = await getDb();
  await db.update(s.users).set({ name: input.name.trim(), phone: input.phone.trim() || null, role: input.role }).where(eq(s.users.id, userId));
  await audit(admin.id, "update_user", "user", userId, input);
}

export async function setUserActive(admin: User, userId: number, active: boolean) {
  assertAdmin(admin);
  if (userId === admin.id && !active) throw new Error("Không thể tự khóa chính mình.");
  const db = await getDb();
  await db.update(s.users).set({ active }).where(eq(s.users.id, userId));
  if (!active) await db.delete(s.sessions).where(eq(s.sessions.userId, userId));
  await audit(admin.id, active ? "unlock_user" : "lock_user", "user", userId);
}

export async function resetPassword(admin: User, userId: number, password: string) {
  assertAdmin(admin);
  checkPassword(password);
  const db = await getDb();
  await db.update(s.users).set({ passwordHash: hashPassword(password) }).where(eq(s.users.id, userId));
  await db.delete(s.sessions).where(eq(s.sessions.userId, userId));
  await audit(admin.id, "reset_password", "user", userId);
}

const rate = z.number().min(0).max(1);
const paramsSchema = z.object({
  threshold: z.number().int().min(0),
  groups: z.array(z.object({ code: z.string().min(1), name: z.string().min(1), vatRate: rate, pitRate: rate, vatReducible: z.boolean() })).min(1, "Cần ít nhất một nhóm ngành"),
  incomeBands: z.array(z.object({ from: z.number().min(0), rate, label: z.string().min(1) })).min(1),
  vatReduction: z.object({ rate, until: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).nullable(),
  costCategories: z.array(z.object({ code: z.string().min(1), name: z.string().min(1) })).min(1),
});

export async function saveTaxParams(admin: User, effectiveFrom: string, data: TaxParams, note: string) {
  assertAdmin(admin);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(effectiveFrom)) throw new Error("Ngày hiệu lực không hợp lệ.");
  const parsed = paramsSchema.safeParse(data);
  if (!parsed.success) throw new Error("Tham số không hợp lệ: " + parsed.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; "));
  const bands = parsed.data.incomeBands;
  if (bands.some((b, i) => i > 0 && b.from <= bands[i - 1].from)) throw new Error("Các bậc thu nhập phải tăng dần theo mức 'từ'.");
  const codes = parsed.data.groups.map((g) => g.code);
  if (new Set(codes).size !== codes.length) throw new Error("Mã nhóm ngành bị trùng.");
  const db = await getDb();
  await db.insert(s.taxParams).values({ effectiveFrom, data: parsed.data, note: note || null, createdBy: admin.id })
    .onConflictDoUpdate({ target: s.taxParams.effectiveFrom, set: { data: parsed.data, note: note || null, createdBy: admin.id } });
  await audit(admin.id, "save_tax_params", "tax_params", effectiveFrom, { note });
}

export type RuleInput = { pattern: string; direction: "in" | "out" | "any"; category: string; priority: number };

export async function addGlobalRule(admin: User, r: RuleInput) {
  assertAdmin(admin);
  if (!r.pattern.trim() || !r.category.trim()) throw new Error("Cần nhập từ khóa và phân loại.");
  if (!["in", "out", "any"].includes(r.direction)) throw new Error("Chiều giao dịch không hợp lệ.");
  const db = await getDb();
  const [row] = await db.insert(s.categoryRules).values({ customerId: null, pattern: r.pattern.trim(), direction: r.direction, category: r.category.trim(), priority: r.priority }).returning();
  return row;
}

export async function deleteRule(admin: User, id: number) {
  assertAdmin(admin);
  const db = await getDb();
  await db.delete(s.categoryRules).where(eq(s.categoryRules.id, id));
}

export async function saveTemplate(admin: User, key: "first" | "reminder", subject: string, body: string) {
  assertAdmin(admin);
  if (!subject.trim() || !body.trim()) throw new Error("Tiêu đề và nội dung không được để trống.");
  const db = await getDb();
  await db.insert(s.emailTemplates).values({ key, subject: subject.trim(), body }).onConflictDoUpdate({ target: s.emailTemplates.key, set: { subject: subject.trim(), body } });
  await audit(admin.id, "save_template", "email_template", key);
}
