"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { txnAction } from "@/app/actions/bank";

export type TxnRow = { id: number; date: string; description: string; amountIn: number; amountOut: number; category: string | null; approved: boolean; includeInRevenue: boolean; industryGroup: string | null; account: string };

export function TxnTable({ customerId, rows, groups, categories, locked }: { customerId: number; rows: TxnRow[]; groups: { code: string; name: string }[]; categories: string[]; locked: boolean }) {
  const [sel, setSel] = useState<number[]>([]);
  const [group, setGroup] = useState(groups[0]?.code ?? "");
  const [cat, setCat] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const toggle = (id: number) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const all = sel.length === rows.length && rows.length > 0;

  function run(op: Parameters<typeof txnAction>[1], ids = sel, opts: Parameters<typeof txnAction>[3] = {}) {
    if (!ids.length) return;
    setMsg(null);
    start(async () => {
      const r = await txnAction(customerId, op, ids, opts);
      if ("error" in r && r.error) { setMsg(r.error); return; }
      if ("needsConfirm" in r && r.needsConfirm) {
        const ok = confirm(`Có thể đã có hóa đơn cho các khoản này:\n\n${r.matches!.join("\n")}\n\nVẫn đưa vào sổ doanh thu? (có thể bị tính trùng doanh thu)`);
        if (ok) { const r2 = await txnAction(customerId, op, ids, { ...opts, confirmed: true }); if ("error" in r2 && r2.error) setMsg(r2.error); }
      }
      if (ids === sel) setSel([]); // thao tác hàng loạt xong thì bỏ chọn, tránh áp nhầm cho lần sau
      router.refresh();
    });
  }

  return (
    <section className="card overflow-hidden">
      {!locked && (
        <div className="flex flex-wrap items-center gap-2 border-b border-line bg-paper px-3 py-2 text-sm">
          <span className="text-muted">Đã chọn {sel.length}:</span>
          <button className="btn btn-sm" disabled={pending || !sel.length} onClick={() => run("approve")}>✓ Duyệt</button>
          <button className="btn btn-sm" disabled={pending || !sel.length} onClick={() => run("unapprove")}>Bỏ duyệt</button>
          <span className="mx-1 h-5 w-px bg-line" />
          <select className="input w-auto py-1 text-xs" value={group} onChange={(e) => setGroup(e.target.value)}>
            {groups.map((g) => <option key={g.code} value={g.code}>{g.code} — {g.name.slice(0, 30)}</option>)}
          </select>
          <button className="btn btn-sm" disabled={pending || !sel.length} onClick={() => run("include", sel, { group })}>Đưa vào sổ doanh thu</button>
          <button className="btn btn-sm" disabled={pending || !sel.length} onClick={() => run("exclude")}>Bỏ khỏi doanh thu</button>
          <span className="mx-1 h-5 w-px bg-line" />
          <input list="cats" className="input w-48 py-1 text-xs" placeholder="Phân loại…" value={cat} onChange={(e) => setCat(e.target.value)} />
          <datalist id="cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
          <button className="btn btn-sm" disabled={pending || !sel.length || !cat} onClick={() => run("category", sel, { category: cat })}>Gán phân loại</button>
        </div>
      )}
      {msg && <p className="bg-danger-soft px-3 py-2 text-sm text-danger">{msg}</p>}
      <table className="tbl">
        <thead><tr>
          <th><input type="checkbox" checked={all} onChange={() => setSel(all ? [] : rows.map((r) => r.id))} disabled={locked} /></th>
          <th>Ngày</th><th>TK</th><th>Nội dung</th><th className="text-right">Tiền vào</th><th className="text-right">Tiền ra</th><th>Phân loại gợi ý</th><th>Duyệt</th><th>Đưa vào sổ doanh thu</th>
        </tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className={sel.includes(r.id) ? "bg-brand-soft/40" : ""}>
              <td><input type="checkbox" checked={sel.includes(r.id)} onChange={() => toggle(r.id)} disabled={locked} /></td>
              <td className="whitespace-nowrap">{r.date.split("-").reverse().join("/")}</td>
              <td className="font-mono text-xs">{r.account}</td>
              <td className="text-xs">{r.description}</td>
              <td className="num">{r.amountIn ? r.amountIn.toLocaleString("vi-VN") : ""}</td>
              <td className="num">{r.amountOut ? r.amountOut.toLocaleString("vi-VN") : ""}</td>
              <td className="text-xs">{r.category ?? <span className="text-muted">—</span>}</td>
              <td>{r.approved ? <span className="badge bg-brand-soft text-brand">Đã duyệt</span> : <span className="badge bg-warn-soft text-warn">Chờ duyệt</span>}</td>
              <td>
                {r.amountIn > 0 ? (
                  <label className="inline-flex cursor-pointer items-center gap-2">
                    <input type="checkbox" className="peer sr-only" checked={r.includeInRevenue} disabled={locked || pending}
                      onChange={() => run(r.includeInRevenue ? "exclude" : "include", [r.id], { group: r.industryGroup ?? group })} />
                    <span className="relative h-5 w-9 rounded-full bg-line transition peer-checked:bg-brand after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-4" />
                    {r.includeInRevenue && <span className="text-xs text-brand">{r.industryGroup}</span>}
                  </label>
                ) : <span className="text-xs text-muted">—</span>}
              </td>
            </tr>
          ))}
          {rows.length === 0 && <tr><td colSpan={9} className="py-8 text-center text-muted">Chưa có giao dịch sao kê trong kỳ.</td></tr>}
        </tbody>
      </table>
    </section>
  );
}
