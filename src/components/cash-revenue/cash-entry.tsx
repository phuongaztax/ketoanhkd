"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveCashRevenueAction } from "@/app/actions/cash-revenue";

type Row = { date: string; description: string; industryGroup: string; amount: string };

const toNumber = (v: string) => {
  const x = Number(v.replace(/[.\s]/g, "").replace(",", "."));
  return Number.isFinite(x) ? Math.round(x) : NaN;
};
const fmt = (v: string) => {
  const n = toNumber(v);
  return v.trim() === "" || Number.isNaN(n) ? v : n.toLocaleString("vi-VN");
};

/** Bảng nhập nhanh nhiều khoản doanh thu thu tiền mặt; lưu xong chỉ giữ lại các dòng lỗi để sửa. */
export function CashEntry({ customerId, groups, defaultDate, minDate, maxDate, locked, defaultDesc }: {
  customerId: number; groups: { code: string; name: string }[]; defaultDate: string; minDate: string; maxDate: string; locked: boolean; defaultDesc: string;
}) {
  const blank = (date = defaultDate): Row => ({ date, description: "", industryGroup: groups[0]?.code ?? "", amount: "" });
  const [rows, setRows] = useState<Row[]>([blank()]);
  const [errors, setErrors] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const set = (i: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const filled = rows.filter((r) => r.amount.trim() !== "");
  const total = filled.reduce((a, r) => a + (toNumber(r.amount) || 0), 0);

  function nextDay(d: string) {
    const x = new Date(d + "T00:00:00Z");
    x.setUTCDate(x.getUTCDate() + 1);
    const s = x.toISOString().slice(0, 10);
    return s > maxDate ? maxDate : s;
  }
  function addRow() {
    setRows((rs) => [...rs, blank(rs.length ? nextDay(rs[rs.length - 1].date) : defaultDate)]);
  }
  function save() {
    setErrors([]); setMessage(null);
    const send = rows.filter((r) => r.amount.trim() !== "");
    if (!send.length) { setErrors(["Chưa nhập số tiền dòng nào."]); return; }
    start(async () => {
      const res = await saveCashRevenueAction(customerId, send.map((r) => ({
        date: r.date, description: r.description, industryGroup: r.industryGroup || null, amount: toNumber(r.amount),
      })));
      if (res.error) { setErrors([res.error]); return; }
      const failed = new Set(res.failed ?? []);
      const keep = send.filter((_, i) => failed.has(i));
      setRows(keep.length ? keep : [blank(nextDay(send[send.length - 1].date))]);
      setErrors((res.errors ?? []).map((e, k) => e.replace(/^Dòng \d+/, `Dòng ${k + 1}`)));
      if (res.saved) setMessage(`Đã ghi ${res.saved} khoản vào sổ.`);
      router.refresh();
    });
  }

  if (locked) return <p className="rounded-md bg-warn-soft px-3 py-2 text-sm text-warn">Kỳ này đã khóa (Đã xong) — không nhập thêm được. Nhờ quản trị mở lại kỳ nếu cần.</p>;

  return (
    <div className="space-y-3">
      <table className="tbl">
        <thead><tr>
          <th className="w-44">Ngày</th><th>Diễn giải</th>{groups.length > 1 && <th className="w-72">Nhóm ngành</th>}<th className="w-48 text-right">Số tiền (đồng)</th><th className="w-12"></th>
        </tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <td><input type="date" className="input" value={r.date} min={minDate} max={maxDate} onChange={(e) => set(i, { date: e.target.value })} /></td>
              <td><input className="input" placeholder={defaultDesc} value={r.description} onChange={(e) => set(i, { description: e.target.value })} /></td>
              {groups.length > 1 && (
                <td>
                  <select className="input" value={r.industryGroup} onChange={(e) => set(i, { industryGroup: e.target.value })}>
                    {groups.map((g) => <option key={g.code} value={g.code}>{g.code} — {g.name}</option>)}
                  </select>
                </td>
              )}
              <td>
                <input className="input num" inputMode="numeric" value={r.amount}
                  onChange={(e) => set(i, { amount: e.target.value })} onBlur={(e) => set(i, { amount: fmt(e.target.value) })}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (i === rows.length - 1) addRow(); } }} />
              </td>
              <td>{rows.length > 1 && <button type="button" className="btn btn-sm btn-danger" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}>×</button>}</td>
            </tr>
          ))}
        </tbody>
        <tfoot><tr>
          <td colSpan={groups.length > 1 ? 3 : 2} className="text-right font-semibold">Cộng ({filled.length} dòng)</td>
          <td className="num font-semibold">{total.toLocaleString("vi-VN")}</td><td></td>
        </tr></tfoot>
      </table>
      <div className="flex items-center gap-2">
        <button type="button" className="btn" onClick={addRow} disabled={pending}>+ Thêm dòng</button>
        <span className="text-xs text-muted">Mẹo: nhấn Enter ở ô số tiền dòng cuối để thêm dòng ngày kế tiếp.</span>
        <button type="button" className="btn btn-primary ml-auto" onClick={save} disabled={pending}>{pending ? "Đang ghi…" : "Ghi vào sổ"}</button>
      </div>
      {errors.length > 0 && <div className="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">{errors.map((e) => <div key={e}>{e}</div>)}</div>}
      {message && <p className="rounded-md bg-brand-soft px-3 py-2 text-sm text-brand">{message}</p>}
    </div>
  );
}
