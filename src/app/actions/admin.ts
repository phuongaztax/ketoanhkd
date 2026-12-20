"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { safe, str, int } from "@/lib/action-utils";
import { createStaff, updateStaff, setUserActive, resetPassword, deleteStaff, transferCustomers, saveTaxParams, addGlobalRule, deleteRule, saveTemplate, type RuleInput } from "@/lib/admin-service";
import { lockPeriods, reopenPeriods, type PeriodRef } from "@/lib/periods-service";
import { runReminders, resendLog, type PlannedMail } from "@/lib/reminders/run";
import type { ActionResult } from "@/components/action-form";
import type { TaxParams } from "@/lib/tax/types";

const role = (f: FormData) => (str(f, "role") === "admin" ? "admin" : "staff") as "admin" | "staff";

export async function addStaffAction(_: ActionResult, f: FormData) {
  return safe(async () => {
    const admin = await requireAdmin();
    await createStaff(admin, { email: str(f, "email"), name: str(f, "name"), phone: str(f, "phone"), role: role(f), password: String(f.get("password") ?? "") });
    revalidatePath("/quan-tri/nhan-vien");
    return { ok: true, message: "Đã thêm nhân viên." };
  });
}

export async function updateStaffAction(_: ActionResult, f: FormData) {
  return safe(async () => {
    const admin = await requireAdmin();
    await updateStaff(admin, int(f, "userId"), { name: str(f, "name"), phone: str(f, "phone"), role: role(f) });
    revalidatePath("/quan-tri/nhan-vien");
    return { ok: true, message: "Đã lưu." };
  });
}

export async function toggleStaffAction(_: ActionResult, f: FormData) {
  return safe(async () => {
    const admin = await requireAdmin();
    await setUserActive(admin, int(f, "userId"), str(f, "active") === "1");
    revalidatePath("/quan-tri/nhan-vien");
  });
}

export async function resetPasswordAction(_: ActionResult, f: FormData) {
  return safe(async () => {
    const admin = await requireAdmin();
    await resetPassword(admin, int(f, "userId"), String(f.get("password") ?? ""));
    return { ok: true, message: "Đã đặt lại mật khẩu; nhân viên phải đăng nhập lại." };
  });
}

export async function deleteStaffAction(_: ActionResult, f: FormData) {
  return safe(async () => {
    const admin = await requireAdmin();
    await deleteStaff(admin, int(f, "userId"));
    revalidatePath("/quan-tri/nhan-vien");
    return { ok: true, message: "Đã xóa nhân viên." };
  });
}

export async function transferCustomersAction(_: ActionResult, f: FormData) {
  return safe(async () => {
    const admin = await requireAdmin();
    const to = str(f, "toUserId");
    const n = await transferCustomers(admin, int(f, "userId"), to === "" ? null : Number(to));
    revalidatePath("/quan-tri/nhan-vien");
    revalidatePath("/");
    return { ok: true, message: n ? `Đã chuyển ${n} khách.` : "Không có khách nào để chuyển." };
  });
}

/** Khóa sổ / mở lại hàng loạt. Mỗi ô chọn gửi "item" = "<customerId>:<periodKey>". */
export async function periodLockAction(_: ActionResult, f: FormData) {
  return safe(async () => {
    const admin = await requireAdmin();
    const items: PeriodRef[] = f.getAll("item").map(String).map((v) => {
      const i = v.indexOf(":");
      return { customerId: Number(v.slice(0, i)), periodKey: v.slice(i + 1) };
    }).filter((x) => Number.isInteger(x.customerId) && x.periodKey);
    if (!items.length) throw new Error("Chưa chọn kỳ nào.");
    const op = str(f, "op");
    let msg: string;
    if (op === "lock") {
      const n = await lockPeriods(admin, items);
      msg = n ? `Đã khóa sổ ${n} kỳ.` : "Các kỳ đã chọn đều đã khóa sẵn.";
    } else if (op === "reopen") {
      const n = await reopenPeriods(admin, items, str(f, "reason"));
      msg = n ? `Đã mở lại ${n} kỳ.` : "Các kỳ đã chọn đều chưa khóa.";
    } else throw new Error("Thao tác không hợp lệ.");
    revalidatePath("/quan-tri/khoa-so");
    revalidatePath("/");
    revalidatePath("/khach-hang", "layout");
    return { ok: true, message: msg };
  });
}

const pct = (f: FormData, k: string) => {
  const v = str(f, k).replace(",", ".");
  return v === "" ? NaN : Math.round(Number(v) * 10000) / 1000000;
};

export async function saveTaxParamsAction(_: ActionResult, f: FormData) {
  return safe(async () => {
    const admin = await requireAdmin();
    const groups: TaxParams["groups"] = [];
    for (let i = 0; f.has(`g_code_${i}`); i++) {
      if (!str(f, `g_code_${i}`)) continue;
      groups.push({ code: str(f, `g_code_${i}`), name: str(f, `g_name_${i}`), vatRate: pct(f, `g_vat_${i}`), pitRate: pct(f, `g_pit_${i}`), vatReducible: f.get(`g_red_${i}`) === "on" });
    }
    const incomeBands: TaxParams["incomeBands"] = [];
    for (let i = 0; f.has(`b_from_${i}`); i++) {
      if (!str(f, `b_label_${i}`)) continue;
      incomeBands.push({ from: int(f, `b_from_${i}`), rate: pct(f, `b_rate_${i}`), label: str(f, `b_label_${i}`) });
    }
    const costCategories: TaxParams["costCategories"] = [];
    for (let i = 0; f.has(`c_code_${i}`); i++) {
      if (!str(f, `c_code_${i}`)) continue;
      costCategories.push({ code: str(f, `c_code_${i}`), name: str(f, `c_name_${i}`) });
    }
    const data: TaxParams = {
      threshold: int(f, "threshold"), groups, incomeBands, costCategories,
      vatReduction: f.get("red_on") === "on" ? { rate: pct(f, "red_rate"), until: str(f, "red_until") } : null,
    };
    await saveTaxParams(admin, str(f, "effectiveFrom"), data, str(f, "note"));
    revalidatePath("/quan-tri/tham-so");
    const { getDb, schema: s } = await import("@/db");
    const { and, eq, gte } = await import("drizzle-orm");
    const db = await getDb();
    const hit = await db.select({ id: s.periods.id }).from(s.periods).where(and(eq(s.periods.status, "da_xong"), gte(s.periods.end, str(f, "effectiveFrom"))));
    const warn = hit.length ? ` Lưu ý: ${hit.length} kỳ đã khóa (Đã xong) có ngày cuối kỳ từ ngày hiệu lực trở đi — số liệu xem lại của các kỳ đó sẽ tính theo bộ tham số mới.` : "";
    return { ok: true, message: `Đã lưu bộ tham số hiệu lực từ ${str(f, "effectiveFrom").split("-").reverse().join("/")}.${warn}` };
  });
}

export async function addRuleAction(_: ActionResult, f: FormData) {
  return safe(async () => {
    const admin = await requireAdmin();
    await addGlobalRule(admin, { pattern: str(f, "pattern"), direction: str(f, "direction") as RuleInput["direction"], category: str(f, "category"), priority: int(f, "priority") || 100 });
    revalidatePath("/quan-tri/quy-tac");
    return { ok: true, message: "Đã thêm quy tắc." };
  });
}

export async function deleteRuleAction(_: ActionResult, f: FormData) {
  return safe(async () => {
    const admin = await requireAdmin();
    await deleteRule(admin, int(f, "id"));
    revalidatePath("/quan-tri/quy-tac");
  });
}

export async function saveTemplateAction(_: ActionResult, f: FormData) {
  return safe(async () => {
    const admin = await requireAdmin();
    const key = str(f, "key") === "reminder" ? "reminder" : "first";
    await saveTemplate(admin, key, str(f, "subject"), String(f.get("body") ?? ""));
    revalidatePath("/quan-tri/email");
    return { ok: true, message: "Đã lưu mẫu." };
  });
}

export type DryRunState = { error?: string; date?: string; due?: { periodKey: string; seq: number } | null; planned?: PlannedMail[]; skipped?: number } | undefined;

export async function dryRunAction(_: DryRunState, f: FormData): Promise<DryRunState> {
  await requireAdmin();
  const date = str(f, "date");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Chọn ngày." };
  const r = await runReminders(date, { dryRun: true });
  return { date, due: r.due, planned: r.planned, skipped: r.skipped };
}

export async function resendAction(_: ActionResult, f: FormData) {
  return safe(async () => {
    await requireAdmin();
    const r = await resendLog(int(f, "logId"));
    revalidatePath("/quan-tri/email");
    return r.ok ? { ok: true, message: "Đã gửi lại." } : { error: r.error };
  });
}
