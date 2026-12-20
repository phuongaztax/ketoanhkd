"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { periodLockAction } from "@/app/actions/admin";
import { STATUS_LABEL, STATUS_CLASS } from "@/lib/ui/format";

export type LockRow = {
  customerId: number; code: string; name: string; taxCode: string; assignedName: string | null;
  periodKey: string; periodLabel: string; deadline: string; status: string;
  changedBy: string | null; changedAt: string | null;
};

const keyOf = (r: LockRow) => `${r.customerId}:${r.periodKey}`;

export function LockTable({ rows }: { rows: LockRow[] }) {
  const [state, run, pending] = useActionState(periodLockAction, undefined);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [reason, setReason] = useState("");
  // Thao tác thành công → bỏ chọn (điều chỉnh state theo kết quả action, không cần effect)
  const [seen, setSeen] = useState(state);
  if (state !== seen) {
    setSeen(state);
    if (state?.ok) { setPicked(new Set()); setReason(""); }
  }
  const allPicked = rows.length > 0 && rows.every((r) => picked.has(keyOf(r)));
  const pickedRows = rows.filter((r) => picked.has(keyOf(r)));
  const toLock = pickedRows.filter((r) => r.status !== "da_xong").length;
  const toOpen = pickedRows.length - toLock;

  const toggle = (k: string) => setPicked((prev) => {
    const next = new Set(prev);
    if (next.has(k)) next.delete(k); else next.add(k);
    return next;
  });

  return (
    <form
      action={run}
      onSubmit={(e) => {
        const op = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value;
        const msg = op === "lock"
          ? `Khóa sổ ${toLock} kỳ? Sau khi khóa, chứng từ và số liệu các kỳ này không sửa được.`
          : `Mở lại ${toOpen} kỳ đã khóa?`;
        if (!window.confirm(msg)) e.preventDefault();
      }}
      className="space-y-3"
    >
      {pickedRows.map((r) => <input key={keyOf(r)} type="hidden" name="item" value={keyOf(r)} />)}

      <div className="card flex flex-wrap items-center gap-3 p-3">
        <span className="text-sm">
          {pickedRows.length ? <>Đã chọn <b>{pickedRows.length}</b> kỳ</> : <span className="text-muted">Chọn các kỳ cần khóa hoặc mở lại</span>}
        </span>
        <button className="btn btn-primary" name="op" value="lock" disabled={pending || toLock === 0}>
          Khóa sổ{toLock ? ` ${toLock} kỳ` : ""}
        </button>
        <span className="mx-1 h-6 w-px bg-line" aria-hidden />
        <input
          className="input w-72" name="reason" value={reason} onChange={(e) => setReason(e.target.value)}
          placeholder="Lý do mở lại (bắt buộc)" aria-label="Lý do mở lại" disabled={toOpen === 0}
        />
        <button className="btn btn-danger" name="op" value="reopen" disabled={pending || toOpen === 0 || !reason.trim()}>
          Mở lại{toOpen ? ` ${toOpen} kỳ` : ""}
        </button>
      </div>

      {state?.error && <p className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">{state.error}</p>}
      {state?.ok && state.message && <p className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand">{state.message}</p>}

      <section className="card overflow-x-auto">
        <table className="tbl">
          <thead>
            <tr>
              <th className="w-10">
                <input type="checkbox" aria-label="Chọn tất cả" checked={allPicked}
                  onChange={() => setPicked(allPicked ? new Set() : new Set(rows.map(keyOf)))} />
              </th>
              <th>Khách hàng</th>
              <th>Kỳ</th>
              <th>Hạn nộp</th>
              <th>Trạng thái</th>
              <th>Đổi lần cuối</th>
              <th>Phụ trách</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const k = keyOf(r);
              const locked = r.status === "da_xong";
              return (
                <tr key={k} className={picked.has(k) ? "bg-brand-soft/50" : ""}>
                  <td><input type="checkbox" aria-label={`Chọn ${r.name} ${r.periodLabel}`} checked={picked.has(k)} onChange={() => toggle(k)} /></td>
                  <td>
                    <Link className="font-medium text-brand hover:underline" href={`/khach-hang/${r.customerId}?ky=${r.periodKey}`}>{r.name}</Link>
                    <div className="font-mono text-xs text-muted">{r.code} · MST {r.taxCode}</div>
                  </td>
                  <td>{r.periodLabel}</td>
                  <td className="whitespace-nowrap">{r.deadline}</td>
                  <td>
                    <span className={`badge ${STATUS_CLASS[r.status]}`}>{locked ? "🔒 " : ""}{STATUS_LABEL[r.status]}</span>
                  </td>
                  <td className="text-xs text-muted">{r.changedBy ? <>{r.changedBy}<br />{r.changedAt}</> : "—"}</td>
                  <td>{r.assignedName ?? <span className="text-muted">Chưa giao</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </form>
  );
}
