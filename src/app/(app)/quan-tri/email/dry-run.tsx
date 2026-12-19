"use client";
import { useActionState } from "react";
import { dryRunAction, type DryRunState } from "@/app/actions/admin";

export function DryRun({ defaultDate }: { defaultDate: string }) {
  const [state, run, pending] = useActionState<DryRunState, FormData>(dryRunAction, undefined);
  return (
    <div className="space-y-3">
      <form action={run} className="flex items-end gap-2">
        <div><label className="label">Ngày chạy thử</label><input className="input" type="date" name="date" defaultValue={state?.date ?? defaultDate} key={state?.date ?? "init"} /></div>
        <button className="btn" disabled={pending}>{pending ? "Đang tính…" : "Chạy thử (không gửi)"}</button>
      </form>
      {state?.error && <p className="text-sm text-danger">{state.error}</p>}
      {state?.date && !state.due && <p className="text-sm text-muted">Ngày {state.date.split("-").reverse().join("/")} không có lịch gửi (chỉ gửi ngày cuối quý và mùng 5, 10, 15 tháng đầu quý sau).</p>}
      {state?.due && (
        <div className="space-y-2">
          <p className="text-sm">Kỳ <b>{state.due.periodKey}</b> · {state.due.seq === 0 ? "gửi lần đầu" : `nhắc lần ${state.due.seq}`} · sẽ gửi <b>{state.planned?.length}</b> email, bỏ qua {state.skipped} khách (đã nhận chứng từ / tắt nhắc / không có email / đã gửi).</p>
          {state.planned?.map((m) => (
            <details key={m.customerId} className="rounded-md border border-line bg-white p-3 text-sm">
              <summary className="cursor-pointer"><b>{m.customerName}</b> → {m.to.join(", ")} · <span className="text-muted">{m.subject}</span></summary>
              <pre className="mt-2 whitespace-pre-wrap font-sans text-xs">{m.text}</pre>
            </details>
          ))}
        </div>
      )}
    </div>
  );
}
