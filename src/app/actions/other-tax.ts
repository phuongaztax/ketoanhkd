"use server";
import { revalidatePath } from "next/cache";
import { requireCustomer } from "@/lib/auth";
import { safe, str, int } from "@/lib/action-utils";
import { addOtherTax, deleteOtherTax } from "@/lib/other-tax-service";
import type { ActionResult } from "@/components/action-form";
import type { OtherTaxKind } from "@/lib/tax/s3a";

const num = (f: FormData, k: string) => {
  const v = str(f, k).replace(/\./g, "").replace(",", ".");
  return v === "" ? 0 : Number(v);
};

export async function addOtherTaxAction(_: ActionResult, f: FormData) {
  return safe(async () => {
    const cid = int(f, "customerId");
    const user = await requireCustomer(cid);
    await addOtherTax(user, cid, {
      date: str(f, "date"), description: str(f, "description"), kind: str(f, "kind") as OtherTaxKind,
      qty: num(f, "qty"), absoluteRate: Math.round(num(f, "absoluteRate")), unitPrice: Math.round(num(f, "unitPrice")), taxRate: num(f, "taxRate") / 100,
    });
    revalidatePath(`/khach-hang/${cid}/so-sach`);
    return { ok: true, message: "Đã thêm." };
  });
}

export async function deleteOtherTaxAction(_: ActionResult, f: FormData) {
  return safe(async () => {
    const cid = int(f, "customerId");
    const user = await requireCustomer(cid);
    await deleteOtherTax(user, cid, int(f, "id"));
    revalidatePath(`/khach-hang/${cid}/so-sach`);
  });
}
