"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { readStatementFile, saveStatement } from "@/app/actions/bank";
import { applyMapping } from "@/lib/import/bank-statement";
import type { ColumnMapping } from "@/db/schema";

export function StatementUpload({ customerId, accounts }: { customerId: number; accounts: { id: number; code: string; bankName: string; accountNo: string }[] }) {
  const [rows, setRows] = useState<string[][] | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping | null>(null);
  const [fileName, setFileName] = useState("");
  const [account, setAccount] = useState<number>(accounts[0]?.id ?? 0);
  const [msg, setMsg] = useState<{ error?: string; info?: string } | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const txns = useMemo(() => (rows && mapping ? applyMapping(rows, mapping) : []), [rows, mapping]);
  const header = rows && mapping ? rows[mapping.headerRow - 1] ?? [] : [];
  const width = rows ? Math.max(...rows.slice(0, 60).map((r) => r.length)) : 0;
  const colOpts = Array.from({ length: width }, (_, i) => ({ i, label: `Cột ${String.fromCharCode(65 + (i % 26))}${header[i] ? ` — ${header[i]}` : ""}` }));

  if (!accounts.length) return <p className="text-sm text-muted">Khách chưa có tài khoản ngân hàng — thêm ở tab Thông tin trước.</p>;

  function read(f: FormData) {
    setMsg(null);
    const file = f.get("file") as File;
    setFileName(file?.name ?? "");
    start(async () => {
      const r = await readStatementFile(customerId, f);
      if (r.error) { setMsg({ error: r.error }); return; }
      setRows(r.rows!);
      setMapping(r.mapping ?? { headerRow: 1, date: 0, description: 1, amountIn: 2, amountOut: 3 });
      if (!r.mapping) setMsg({ error: "Không tự nhận được các cột — hãy chọn cột bên dưới." });
    });
  }
  function save() {
    start(async () => {
      const r = await saveStatement(customerId, account, fileName, txns, mapping!);
      if ("error" in r && r.error) { setMsg({ error: r.error }); return; }
      const ok = r as { inserted: number; skippedLocked: number; skippedDuplicate: number };
      setMsg({ info: `Đã nhập ${ok.inserted} giao dịch${ok.skippedLocked ? `, bỏ qua ${ok.skippedLocked} giao dịch thuộc kỳ đã khóa` : ""}${ok.skippedDuplicate ? `, bỏ qua ${ok.skippedDuplicate} giao dịch đã có (nhập trùng)` : ""}. Kiểm tra phân loại và duyệt ở bảng dưới.` });
      setRows(null); setMapping(null);
      router.refresh();
    });
  }
  const sel = (k: keyof ColumnMapping, label: string, allowNone = false) => (
    <div><label className="label">{label}</label>
      <select className="input" value={(mapping?.[k] as number) ?? -1} onChange={(e) => setMapping((m) => ({ ...m!, [k]: Number(e.target.value) }))}>
        {allowNone && <option value={-1}>— không dùng —</option>}
        {colOpts.map((c) => <option key={c.i} value={c.i}>{c.label}</option>)}
      </select>
    </div>
  );
  return (
    <section className="card p-5">
      <h2 className="h2 mb-3">Tải sao kê ngân hàng</h2>
      {!rows ? (
        <form action={read} className="flex flex-wrap items-end gap-3">
          <div><label className="label">Tài khoản</label>
            <select className="input" name="bankAccountId" value={account} onChange={(e) => setAccount(Number(e.target.value))}>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.code} — {a.bankName} {a.accountNo}</option>)}
            </select>
          </div>
          <div><label className="label">File sao kê (.xlsx, .csv)</label><input className="input" type="file" name="file" accept=".xlsx,.xls,.csv" required /></div>
          <button className="btn btn-primary" disabled={pending}>{pending ? "Đang đọc…" : "Đọc file"}</button>
        </form>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-muted">Ghép cột cho file <b>{fileName}</b> (lần sau tự nhớ theo ngân hàng của khách này).</p>
          <div className="grid grid-cols-6 gap-3">
            <div><label className="label">Dòng tiêu đề</label><input className="input" type="number" min={1} value={mapping!.headerRow} onChange={(e) => setMapping((m) => ({ ...m!, headerRow: Math.max(1, Number(e.target.value)) }))} /></div>
            {sel("date", "Ngày")}
            {sel("description", "Nội dung")}
            {sel("amountIn", "Tiền vào (Ghi có)", true)}
            {sel("amountOut", "Tiền ra (Ghi nợ)", true)}
            {sel("amountSigned", "Hoặc: số tiền có dấu ±", true)}
          </div>
          <div className="max-h-80 overflow-auto rounded-md border border-line">
            <table className="tbl">
              <thead className="sticky top-0"><tr><th>Ngày</th><th>Nội dung</th><th className="text-right">Tiền vào</th><th className="text-right">Tiền ra</th></tr></thead>
              <tbody>{txns.slice(0, 200).map((t, i) => (
                <tr key={i}><td>{t.date.split("-").reverse().join("/")}</td><td className="text-xs">{t.description}</td><td className="num">{t.amountIn ? t.amountIn.toLocaleString("vi-VN") : ""}</td><td className="num">{t.amountOut ? t.amountOut.toLocaleString("vi-VN") : ""}</td></tr>
              ))}</tbody>
            </table>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm">{txns.length} giao dịch · vào {txns.reduce((a, t) => a + t.amountIn, 0).toLocaleString("vi-VN")} · ra {txns.reduce((a, t) => a + t.amountOut, 0).toLocaleString("vi-VN")}</span>
            <span className="flex gap-2"><button className="btn" onClick={() => setRows(null)}>Hủy</button><button className="btn btn-primary" disabled={pending || !txns.length} onClick={save}>Nhập {txns.length} giao dịch</button></span>
          </div>
        </div>
      )}
      {msg?.info && <p className="mt-3 rounded-md bg-brand-soft px-3 py-2 text-sm text-brand">{msg.info}</p>}
      {msg?.error && <p className="mt-3 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">{msg.error}</p>}
    </section>
  );
}
