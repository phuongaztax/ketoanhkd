"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { removeDocument } from "@/app/actions/documents";

export function DeleteDocButton({ customerId, docId, redirectTo }: { customerId: number; docId: number; redirectTo?: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button className="btn btn-sm btn-danger" disabled={pending} onClick={() => {
      if (!confirm("Xóa chứng từ này?")) return;
      start(async () => {
        const r = await removeDocument(customerId, docId);
        if (r.error) alert(r.error);
        else if (redirectTo) router.push(redirectTo); else router.refresh();
      });
    }}>Xóa</button>
  );
}
