import { PeriodLockedError } from "@/lib/periods-service";
import type { ActionResult } from "@/components/action-form";

export const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
export const int = (f: FormData, k: string) => {
  const v = str(f, k).replace(/[.\s,]/g, "");
  return v === "" ? 0 : Number.parseInt(v, 10) || 0;
};

/** Bọc server action: lỗi nghiệp vụ → thông báo, không làm sập trang. Lỗi điều hướng của Next được ném lại. */
export async function safe(fn: () => Promise<ActionResult | void>): Promise<ActionResult> {
  try {
    return (await fn()) ?? { ok: true, message: "Đã lưu." };
  } catch (e) {
    if (e && typeof e === "object" && "digest" in e && String((e as { digest: unknown }).digest).startsWith("NEXT_")) throw e;
    if (e instanceof PeriodLockedError) return { error: e.message };
    const msg = e instanceof Error ? e.message : String(e);
    if (/duplicate key|unique/i.test(msg)) return { error: "Dữ liệu bị trùng (mã khách, MST hoặc số hóa đơn đã tồn tại)." };
    return { error: msg };
  }
}
