import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { listCustomers } from "@/lib/customers-service";
import { getLedgers } from "@/lib/ledger-service";
import { buildDocs } from "@/lib/export/ledger-docs";
import { COVER_SHEET } from "@/lib/export/cover";
import { METHOD_LABEL, STATUS_LABEL, STATUS_CLASS, fmtMoney } from "@/lib/ui/format";
import { todayVN, periodRange } from "@/lib/tax/periods";
import { currentFilingPeriod } from "@/lib/periods-service";

/** Trung tâm sổ kế toán: mọi khách hàng, kỳ đang chọn, mở thẳng từng sổ / tờ khai. */
export default async function LedgerHubPage({ searchParams }: PageProps<"/so-ke-toan">) {
  const user = await requireUser();
  const sp = await searchParams;
  const ky = String(sp.ky ?? "");
  const q = String(sp.q ?? "").trim().toLowerCase();
  const cur = currentFilingPeriod("quarter", todayVN());
  const cy = +cur.key.slice(0, 4), cq = +cur.key.slice(-1);
  const quarters = Array.from({ length: 6 }, (_, k) => { const i = cq - k; return i >= 1 ? periodRange("Q", cy, i) : periodRange("Q", cy - 1, i + 4); });
  const rows = (await listCustomers(user, todayVN(), ky || undefined))
    .filter((r) => r.active && (!q || r.name.toLowerCase().includes(q) || r.taxCode.includes(q) || r.code.toLowerCase().includes(q)));
  const items = await Promise.all(rows.map(async (r) => {
    const bundle = await getLedgers(r.id, r.periodKey);
    return { r, docs: buildDocs(bundle), result: bundle.result };
  }));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="h1">Sổ kế toán</h1>
        <p className="text-sm text-muted">Sổ S1a–S3a và tờ khai 01/CNKD, 01/TKN-CNKD (TT 152/2025) của từng hộ kinh doanh. Bấm tên sổ để xem, hoặc xuất Excel / in cả bộ.</p>
      </div>

      <form className="card flex flex-wrap items-end gap-3 p-3">
        <div className="min-w-64 flex-1"><label className="label">Tìm theo tên, MST, mã</label><input className="input" name="q" defaultValue={q} /></div>
        <div><label className="label">Kỳ</label>
          <select className="input" name="ky" defaultValue={ky}>
            <option value="">Kỳ đang làm</option>
            {quarters.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
          </select>
        </div>
        <button className="btn">Xem</button>
      </form>

      <div className="space-y-3">
        {items.map(({ r, docs, result }) => (
          <div key={r.id} className="card p-4">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <Link className="font-semibold text-brand hover:underline" href={`/khach-hang/${r.id}/so-sach?ky=${r.periodKey}`}>{r.name}</Link>
              <span className="font-mono text-xs text-muted">MST {r.taxCode} · {r.code}</span>
              <span className="text-xs text-muted">{METHOD_LABEL[r.taxMethod]} · {r.periodLabel}</span>
              <span className={`badge ${STATUS_CLASS[r.status]}`}>{STATUS_LABEL[r.status]}</span>
              <span className="ml-auto text-sm text-muted">GTGT <b className="font-mono text-ink">{fmtMoney(result.vatTotal)}</b> · TNCN <b className="font-mono text-ink">{fmtMoney(result.pitTotal)}</b> · Tổng <b className="font-mono text-brand">{fmtMoney(result.taxTotal)}</b></span>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Link className="btn btn-sm" href={`/khach-hang/${r.id}/so-sach?ky=${r.periodKey}&so=${COVER_SHEET}`}>📘 Bìa sổ</Link>
              {docs.map((d) => (
                <Link key={d.sheet} title={d.title} className="btn btn-sm"
                  href={`/khach-hang/${r.id}/so-sach?ky=${r.periodKey}&so=${encodeURIComponent(d.sheet)}`}>
                  📒 {d.sheet}{d.draft ? " *" : ""}
                </Link>
              ))}
              <span className="ml-auto flex gap-2">
                <a className="btn btn-sm" href={`/api/xuat/${r.id}/${r.periodKey}`}>⬇ Excel</a>
                <a className="btn btn-sm" href={`/in/${r.id}/${r.periodKey}`} target="_blank" rel="noreferrer">🖨 In / PDF</a>
              </span>
            </div>
          </div>
        ))}
        {items.length === 0 && <p className="card py-8 text-center text-muted">Không có khách hàng phù hợp.</p>}
      </div>
      <p className="text-xs text-muted">* Tờ khai có bố cục mô phỏng.</p>
    </div>
  );
}
