"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb, schema as s, type PeriodStatus } from "@/db";
import { requireAdmin, requireCustomer, requireUser } from "@/lib/auth";
import { audit } from "@/lib/access";
import { safe, str, int } from "@/lib/action-utils";
import { ensurePeriod, markReceived, setPeriodStatus } from "@/lib/periods-service";
import { periodStatuses } from "@/db/schema";
import type { ActionResult } from "@/components/action-form";
import { guardCustomerSettings, guardOpeningChange } from "@/lib/settings-guard";
import { validateTaxChoice } from "@/lib/tax/household";

const TAX_METHODS = ["exempt", "ratio", "income"] as const;
const FREQS = ["month", "quarter", "year"] as const;

function readCustomer(f: FormData, isAdmin: boolean) {
  const groups = f.getAll("industryGroups").map(String).filter(Boolean);
  const openingRevenueByGroup: Record<string, number> = {};
  for (const g of groups) {
    const v = int(f, `opening_${g}`);
    if (v) openingRevenueByGroup[g] = v;
  }
  const taxMethod = str(f, "taxMethod") as (typeof TAX_METHODS)[number];
  const filingFrequency = str(f, "filingFrequency") as (typeof FREQS)[number];
  if (!TAX_METHODS.includes(taxMethod)) throw new Error("Phương pháp thuế không hợp lệ");
  const revenueGroup = int(f, "revenueGroup");
  validateTaxChoice(revenueGroup, taxMethod);
  if (!FREQS.includes(filingFrequency)) throw new Error("Kỳ khai không hợp lệ");
  const taxCode = str(f, "taxCode");
  if (!/^\d{10}(-\d{3})?$|^\d{12}$/.test(taxCode)) throw new Error("MST phải gồm 10 số (hoặc 10 số-3 số) hoặc 12 số (CCCD).");
  if (!str(f, "name")) throw new Error("Chưa nhập tên hộ kinh doanh.");
  if (!groups.length) throw new Error("Chọn ít nhất một nhóm ngành.");
  const emails = str(f, "emails").split(/[,;\s]+/).map((e) => e.trim()).filter(Boolean);
  const bad = emails.find((e) => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e));
  if (bad) throw new Error(`Email không hợp lệ: ${bad}`);
  const data = {
    name: str(f, "name"), taxCode, ownerName: str(f, "ownerName") || null, address: str(f, "address") || null,
    businessLocation: str(f, "businessLocation") || null, phone: str(f, "phone") || null, emails,
    taxMethod, revenueGroup, filingFrequency, industryGroups: groups,
    expectedAnnualRevenue: int(f, "expectedAnnualRevenue"),
    openingDate: str(f, "openingDate") || "2025-12-31",
    openingCash: int(f, "openingCash"), openingRevenueByGroup,
    notes: str(f, "notes") || null,
    active: f.get("active") === "on",
  };
  if (!isAdmin) return data;
  const assigned = int(f, "assignedUserId");
  return { ...data, assignedUserId: assigned || null, remindersEnabled: f.get("remindersEnabled") === "on" };
}

export async function createCustomer(_p: ActionResult, f: FormData): Promise<ActionResult> {
  const user = await requireAdmin();
  let id = 0;
  const res = await safe(async () => {
    const db = await getDb();
    const code = str(f, "code");
    if (!code) throw new Error("Chưa nhập mã khách.");
    const [c] = await db.insert(s.customers).values({ code, ...readCustomer(f, true) }).returning();
    id = c.id;
    await audit(user.id, "create_customer", "customer", c.id, { code });
  });
  if (res?.error) return res;
  redirect(`/khach-hang/${id}/thong-tin`);
}

export async function updateCustomer(_p: ActionResult, f: FormData): Promise<ActionResult> {
  const id = int(f, "id");
  const user = await requireCustomer(id);
  return safe(async () => {
    const db = await getDb();
    const data = readCustomer(f, user.role === "admin");
    const [before] = await db.select().from(s.customers).where(eq(s.customers.id, id));
    await guardCustomerSettings(id, before, data);
    await db.update(s.customers).set(data).where(eq(s.customers.id, id));
    await audit(user.id, "update_customer", "customer", id);
    revalidatePath(`/khach-hang/${id}`, "layout");
  });
}

export async function addBankAccount(_p: ActionResult, f: FormData): Promise<ActionResult> {
  const id = int(f, "customerId");
  const user = await requireCustomer(id);
  return safe(async () => {
    const code = str(f, "code").toUpperCase();
    if (!code || !str(f, "bankName") || !str(f, "accountNo")) throw new Error("Nhập đủ mã, ngân hàng và số tài khoản.");
    if (int(f, "openingBalance")) await guardOpeningChange(id);
    const db = await getDb();
    await db.insert(s.bankAccounts).values({ customerId: id, code, bankName: str(f, "bankName"), accountNo: str(f, "accountNo"), openingBalance: int(f, "openingBalance") });
    await audit(user.id, "add_bank_account", "customer", id, { code });
    revalidatePath(`/khach-hang/${id}`, "layout");
    return { ok: true, message: "Đã thêm tài khoản." };
  });
}

export async function deleteBankAccount(_p: ActionResult, f: FormData): Promise<ActionResult> {
  const id = int(f, "customerId");
  const user = await requireCustomer(id);
  return safe(async () => {
    await guardOpeningChange(id);
    const db = await getDb();
    const accountId = int(f, "accountId");
    const [used] = await db.select({ id: s.documents.id }).from(s.documents).where(and(eq(s.documents.customerId, id), eq(s.documents.paymentMethod, `bank:${accountId}`))).limit(1);
    if (used) throw new Error("Tài khoản đang được dùng trong chứng từ (thanh toán qua tài khoản này) nên không xóa được.");
    try {
      await db.delete(s.bankAccounts).where(and(eq(s.bankAccounts.id, accountId), eq(s.bankAccounts.customerId, id)));
    } catch {
      throw new Error("Tài khoản đã có sao kê nên không xóa được.");
    }
    await audit(user.id, "delete_bank_account", "customer", id, { accountId });
    revalidatePath(`/khach-hang/${id}`, "layout");
    return { ok: true, message: "Đã xóa tài khoản." };
  });
}

export async function addInventoryItem(_p: ActionResult, f: FormData): Promise<ActionResult> {
  const id = int(f, "customerId");
  await requireCustomer(id);
  return safe(async () => {
    if (!str(f, "name") || !str(f, "unit")) throw new Error("Nhập tên hàng và đơn vị tính.");
    if (str(f, "openingQty").replace(/[0.,\s]/g, "")) await guardOpeningChange(id);
    const db = await getDb();
    await db.insert(s.inventoryItems).values({ customerId: id, name: str(f, "name"), unit: str(f, "unit"), openingQty: Number(str(f, "openingQty").replace(",", ".")) || 0, openingUnitPrice: int(f, "openingUnitPrice") });
    revalidatePath(`/khach-hang/${id}`, "layout");
    return { ok: true, message: "Đã thêm mặt hàng." };
  });
}

export async function changePeriodStatus(_p: ActionResult, f: FormData): Promise<ActionResult> {
  const id = int(f, "customerId");
  const user = await requireCustomer(id);
  return safe(async () => {
    const status = str(f, "status") as PeriodStatus;
    if (!periodStatuses.includes(status)) throw new Error("Trạng thái không hợp lệ");
    const p = await ensurePeriod(id, str(f, "periodKey"));
    if (p.customerId !== id) throw new Error("Kỳ không thuộc khách này");
    await setPeriodStatus(user, p.id, status, str(f, "reason"));
    revalidatePath(`/khach-hang/${id}`, "layout");
    revalidatePath("/");
    return { ok: true, message: "Đã cập nhật trạng thái." };
  });
}

export async function toggleReceived(f: FormData) {
  const id = int(f, "customerId");
  const user = await requireCustomer(id);
  await markReceived(user, id, str(f, "quarterKey"), str(f, "received") === "1");
  revalidatePath(`/khach-hang/${id}`, "layout");
  revalidatePath("/");
}

