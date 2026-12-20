"use server";
import { revalidatePath } from "next/cache";
import { requireCustomer } from "@/lib/auth";
import { saveCashRevenue, type CashRevenueRow } from "@/lib/cash-revenue-service";

export async function saveCashRevenueAction(customerId: number, rows: CashRevenueRow[]): Promise<{ saved?: number; errors?: string[]; failed?: number[]; error?: string }> {
  const user = await requireCustomer(customerId);
  try {
    const clean = rows.map((r) => ({ date: String(r.date ?? ""), description: String(r.description ?? ""), industryGroup: r.industryGroup ? String(r.industryGroup) : null, amount: Number(r.amount) }));
    const res = await saveCashRevenue(user, customerId, clean);
    if (res.saved) revalidatePath(`/khach-hang/${customerId}`, "layout");
    return res;
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
}
