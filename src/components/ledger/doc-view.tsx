import type { LedgerDoc } from "@/lib/export/ledger-docs";

const fmt = (v: string | number | null, num?: boolean) =>
  v === null ? "" : typeof v === "number" ? (num || Number.isInteger(v) ? v.toLocaleString("vi-VN", { maximumFractionDigits: 0 }) : String(v)) : v;

export function DocView({ doc }: { doc: LedgerDoc }) {
  return (
    <article className="print-page mx-auto bg-white p-8 text-[13px] leading-snug text-black shadow-sm print:shadow-none" style={{ fontFamily: "'Times New Roman', serif" }}>
      <div className="text-right">
        <p className="font-bold">Mẫu số {doc.code}</p>
        <p className="text-[11px] italic">{doc.subtitle}</p>
      </div>
      {doc.draft && <p className="no-print mt-2 rounded bg-warn-soft px-2 py-1 text-center text-xs font-semibold text-warn" style={{ fontFamily: "inherit" }}>Bố cục mô phỏng — đối chiếu mẫu gốc trước khi nộp</p>}
      <h2 className="mt-4 text-center text-base font-bold">{doc.title}</h2>
      <dl className="mt-3 space-y-0.5">
        {doc.info.map(([k, v]) => <div key={k}><dt className="inline">{k}: </dt><dd className="inline font-semibold">{v}</dd></div>)}
      </dl>
      <table className="mt-3 w-full border-collapse">
        <thead>
          <tr>{doc.columns.map((c, i) => <th key={i} className="border border-black/60 bg-black/5 px-1.5 py-1 text-center font-bold">{c.label}</th>)}</tr>
          {doc.colLetters && <tr>{doc.colLetters.map((l, i) => <th key={i} className="border border-black/60 px-1 text-center text-[11px] font-normal italic">{l}</th>)}</tr>}
        </thead>
        <tbody>
          {doc.rows.map((r, i) => (
            <tr key={i} className={r.kind === "grand" ? "bg-black/5 font-bold" : r.kind === "total" || r.kind === "group" ? "font-bold" : ""}>
              {r.kind === "group" ? (
                <td colSpan={doc.columns.length} className="border border-black/60 px-1.5 py-0.5">{r.cells.filter((v) => v !== null).join(" — ")}</td>
              ) : r.cells.map((v, j) => (
                <td key={j} className={`border border-black/60 px-1.5 py-0.5 align-top ${doc.columns[j]?.num ? "whitespace-nowrap text-right tabular-nums" : ""}`}>{fmt(v, doc.columns[j]?.num)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {doc.notes?.map((n) => <p key={n} className="mt-2 text-[11px] italic">Ghi chú: {n}</p>)}
      <div className="mt-6 flex justify-end">
        <div className="w-80 text-center">
          <p className="italic">Ngày ...... tháng ...... năm ......</p>
          <p className="font-bold">{doc.signer}</p>
          <p className="text-[11px] italic">(Ký, họ tên, đóng dấu nếu có)</p>
          <div className="h-16" />
        </div>
      </div>
    </article>
  );
}
