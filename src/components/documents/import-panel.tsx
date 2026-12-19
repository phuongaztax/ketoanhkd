"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { previewInvoiceFiles, readPdfInvoice, saveImportedRows, type PreviewRow, type EditorPayload } from "@/app/actions/documents";
import { InvoiceEditor, emptyPayload, KIND_LABEL, type DocOptions } from "./invoice-editor";
import type { DocKind } from "@/lib/documents-service";

type Mode = "excel" | "xml" | "pdf" | "manual";
const fmt = (n: number) => (n ? n.toLocaleString("vi-VN") : "-");

export function ImportPanel({ customerId, options }: { customerId: number; options: DocOptions }) {
  const [mode, setMode] = useState<Mode | null>(null);
  const tabs: [Mode, string, string][] = [
    ["excel", "Nhập từ Excel", "File mẫu của app hoặc bảng kê tải từ cổng hóa đơn điện tử"],
    ["xml", "Tải hóa đơn XML", "Chọn nhiều file XML một lúc — đọc chính xác 100%"],
    ["pdf", "Đọc hóa đơn PDF", "AI đọc file PDF/scan, bạn kiểm tra rồi lưu"],
    ["manual", "Nhập tay", "Hóa đơn giấy, bảng lương, chứng từ khác"],
  ];
  return (
    <section className="card p-5">
      <div className="grid grid-cols-4 gap-3">
        {tabs.map(([k, t, desc]) => (
          <button key={k} onClick={() => setMode(mode === k ? null : k)} className={`rounded-lg border p-3 text-left transition ${mode === k ? "border-brand bg-brand-soft" : "border-line hover:bg-paper"}`}>
            <div className="text-sm font-semibold">{t}</div><div className="mt-0.5 text-xs text-muted">{desc}</div>
          </button>
        ))}
      </div>
      {mode && (
        <div className="mt-5 border-t border-line pt-5">
          {(mode === "excel" || mode === "xml") && <FileImport key={mode} mode={mode} customerId={customerId} options={options} onDone={() => setMode(null)} />}
          {mode === "pdf" && <PdfImport customerId={customerId} options={options} />}
          {mode === "manual" && <InvoiceEditor customerId={customerId} options={options} initial={emptyPayload()} onSaved={() => setMode(null)} />}
        </div>
      )}
    </section>
  );
}

function FileImport({ mode, customerId, options, onDone }: { mode: "excel" | "xml"; customerId: number; options: DocOptions; onDone: () => void }) {
  const [rows, setRows] = useState<(PreviewRow & { include: boolean })[] | null>(null);
  const [msg, setMsg] = useState<{ error?: string; info?: string } | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  void onDone;

  function upload(form: FormData) {
    setMsg(null);
    form.set("mode", mode);
    start(async () => {
      const r = await previewInvoiceFiles(customerId, form);
      if (r.error) setMsg({ error: r.error });
      else setRows(r.rows!.map((x) => ({ ...x, include: !x.duplicate && !x.problem && !!x.kind })));
    });
  }
  function save() {
    const sel = rows!.filter((r) => r.include);
    start(async () => {
      const payload: EditorPayload[] = sel.map((r) => ({ ...r, kind: r.kind!, source: mode, lines: r.lines.map((l) => ({ ...l, inventoryItemId: null })) }));
      const r = await saveImportedRows(customerId, payload);
      if (r.error) { setMsg({ error: r.error }); return; }
      const parts = [`Đã lưu ${r.saved} chứng từ.`];
      if (r.duplicates?.length) parts.push(`Bỏ qua ${r.duplicates.length} trùng: ${r.duplicates.join(", ")}.`);
      setMsg({ info: parts.join(" "), error: r.errors?.length ? r.errors.join("\n") : undefined });
      setRows(null);
      router.refresh();
    });
  }

  if (!rows) {
    return (
      <form action={upload} className="flex flex-wrap items-end gap-3">
        <div><label className="label">{mode === "excel" ? "File Excel (.xlsx)" : "File XML (chọn nhiều)"}</label>
          <input className="input" type="file" name="file" accept={mode === "excel" ? ".xlsx,.xls,.csv" : ".xml"} multiple={mode === "xml"} required />
        </div>
        <div><label className="label">Hóa đơn không ghi loại thì coi là</label>
          <select className="input" name="defaultKind" defaultValue="purchase">
            <option value="purchase">Mua vào</option><option value="sale">Bán ra</option>
          </select>
          <input type="hidden" name="forceKind" value="1" />
        </div>
        <button className="btn btn-primary" disabled={pending}>{pending ? "Đang đọc…" : "Đọc file"}</button>
        {mode === "excel" && <a className="btn" href="/api/mau-excel">Tải file Excel mẫu</a>}
        <span className="basis-full text-xs text-muted">XML tự nhận bán ra/mua vào theo MST người bán/người mua so với MST của khách.</span>
        {msg?.info && <p className="basis-full rounded-md bg-brand-soft px-3 py-2 text-sm text-brand">{msg.info}</p>}
        {msg?.error && <p className="basis-full whitespace-pre-line rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">{msg.error}</p>}
      </form>
    );
  }
  const upd = (i: number, patch: Partial<PreviewRow & { include: boolean }>) => setRows((rs) => rs!.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const count = rows.filter((r) => r.include).length;
  return (
    <div className="space-y-3">
      <p className="text-sm">Đọc được <b>{rows.length}</b> dòng. Kiểm tra, bỏ chọn dòng sai rồi bấm lưu. Dòng trùng hoặc lỗi đã được bỏ chọn sẵn.</p>
      <div className="max-h-[480px] overflow-auto rounded-md border border-line">
        <table className="tbl">
          <thead className="sticky top-0"><tr><th></th><th>Loại</th><th>Ký hiệu - Số</th><th>Ngày</th><th>Đối tác</th><th>Diễn giải</th><th>Nhóm / Khoản mục</th><th className="text-right">Tổng tiền</th><th>Ghi chú</th></tr></thead>
          <tbody>{rows.map((r, i) => (
            <tr key={i} className={r.problem || r.duplicate ? "bg-danger-soft/40" : ""}>
              <td><input type="checkbox" checked={r.include} onChange={(e) => upd(i, { include: e.target.checked })} disabled={!r.kind || !r.date} /></td>
              <td><select className="input w-32" value={r.kind ?? ""} onChange={(e) => upd(i, { kind: e.target.value as DocKind })}>
                <option value="" disabled>—</option>{Object.entries(KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></td>
              <td className="font-mono text-xs">{r.series}-{r.number}</td>
              <td className="whitespace-nowrap">{r.date ? r.date.split("-").reverse().join("/") : <span className="text-danger">?</span>}</td>
              <td className="text-xs">{r.kind === "sale" ? r.buyerName : r.sellerName}<div className="font-mono text-muted">{r.kind === "sale" ? r.buyerTaxCode : r.sellerTaxCode}</div></td>
              <td className="text-xs">{r.description}</td>
              <td>{r.kind === "sale" ? (
                <select className="input w-28" value={r.industryGroup ?? ""} onChange={(e) => upd(i, { industryGroup: e.target.value || null })}>
                  <option value="">Mặc định</option>{options.groups.map((g) => <option key={g.code} value={g.code}>{g.code}</option>)}</select>
              ) : r.kind === "purchase" || r.kind === "other" ? (
                <select className="input w-28" value={r.costCategory ?? ""} onChange={(e) => upd(i, { costCategory: e.target.value || null })}>
                  <option value="">—</option>{options.costs.map((c) => <option key={c.code} value={c.code} title={c.name}>{c.code}) {c.name.slice(0, 18)}</option>)}</select>
              ) : null}</td>
              <td className="num">{fmt(r.total)}</td>
              <td className="text-xs text-danger">{r.duplicate ? "Đã có trong hệ thống" : r.problem}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <div className="flex justify-end gap-2">
        <button className="btn" onClick={() => setRows(null)}>Hủy</button>
        <button className="btn btn-primary" onClick={save} disabled={pending || count === 0}>{pending ? "Đang lưu…" : `Lưu ${count} chứng từ`}</button>
      </div>
      {msg?.error && <p className="whitespace-pre-line rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">{msg.error}</p>}
    </div>
  );
}

function PdfImport({ customerId, options }: { customerId: number; options: DocOptions }) {
  const [url, setUrl] = useState<string | null>(null);
  const [initial, setInitial] = useState<EditorPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  function read(form: FormData) {
    const file = form.get("file") as File;
    if (!file?.size) return;
    setUrl(URL.createObjectURL(file));
    setError(null);
    start(async () => {
      const r = await readPdfInvoice(customerId, form);
      if (r.error) { setError(r.error); setInitial({ ...emptyPayload(), source: "pdf" }); return; }
      setInitial({ ...r.invoice!, kind: r.kind ?? "purchase", payment: "Không", source: "pdf", lines: r.invoice!.lines.map((l) => ({ ...l, inventoryItemId: null })) });
    });
  }
  return (
    <div className="space-y-4">
      <form action={read} className="flex items-end gap-3">
        <div><label className="label">File hóa đơn PDF</label><input className="input" type="file" name="file" accept="application/pdf" required /></div>
        <button className="btn btn-primary" disabled={pending}>{pending ? "AI đang đọc…" : "Đọc hóa đơn"}</button>
      </form>
      {error && <p className="rounded-md bg-warn-soft px-3 py-2 text-sm text-warn">{error} Bạn vẫn có thể nhập tay bên dưới.</p>}
      {initial && (
        <div className="grid grid-cols-2 gap-5">
          {url && <iframe src={url} className="h-[720px] w-full rounded-md border border-line" title="Hóa đơn PDF" />}
          <div>
            {initial.errors?.length > 0 && <p className="mb-3 rounded-md bg-warn-soft px-3 py-2 text-sm text-warn">Cần kiểm tra: {initial.errors.join("; ")}</p>}
            <InvoiceEditor key={JSON.stringify(initial).length} customerId={customerId} options={options} initial={initial} onSaved={() => { setInitial(null); setUrl(null); }} />
          </div>
        </div>
      )}
    </div>
  );
}
