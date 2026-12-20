import Link from "next/link";
import { requireCustomer } from "@/lib/auth";
import { getCustomer } from "@/lib/customers-service";
import { getLedgers } from "@/lib/ledger-service";
import { periodOptions, selectedPeriod } from "@/lib/period-options";
import { PeriodSelect } from "@/components/customer-tabs";
import { buildDocs } from "@/lib/export/ledger-docs";
import { DocView } from "@/components/ledger/doc-view";
import { CoverView } from "@/components/ledger/cover-view";
import { buildCover, COVER_SHEET } from "@/lib/export/cover";
import { fmtMoney } from "@/lib/ui/format";
import { OtherTaxPanel } from "@/components/ledger/other-tax-panel";
import { and, eq, gte, lte } from "drizzle-orm";
import { getDb, schema as s } from "@/db";

export default async function BooksPage({ params, searchParams }: PageProps<"/khach-hang/[id]/so-sach">) {
  const id = Number((await params).id);
  await requireCustomer(id);
  const sp = await searchParams;
  const c = (await getCustomer(id))!;
  const period = selectedPeriod(c.filingFrequency, sp.ky);
  const bundle = await getLedgers(id, period.key);
  const docs = buildDocs(bundle);
  const pick = typeof sp.so === "string" ? sp.so : docs[0]?.sheet;
  const showCover = pick === COVER_SHEET;
  const doc = docs.find((d) => d.sheet === pick) ?? docs[0];
  const r = bundle.result;
  const db = await getDb();
  const otherRows = await db.select().from(s.otherTaxEntries).where(and(eq(s.otherTaxEntries.customerId, id), gte(s.otherTaxEntries.date, period.start), lte(s.otherTaxEntries.date, period.end)));
  const [locked] = await db.select().from(s.periods).where(and(eq(s.periods.customerId, id), eq(s.periods.status, "da_xong"), lte(s.periods.start, period.start), gte(s.periods.end, period.end)));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <PeriodSelect options={periodOptions(c.filingFrequency).map((p) => ({ key: p.key, label: p.label }))} value={period.key} />
        <span className="text-sm text-muted">GTGT <b className="font-mono text-ink">{fmtMoney(r.vatTotal)}</b> · TNCN <b className="font-mono text-ink">{fmtMoney(r.pitTotal)}</b> · Tổng thuế <b className="font-mono text-brand">{fmtMoney(r.taxTotal)}</b></span>
        <div className="ml-auto flex gap-2">
          <a className="btn" href={`/api/xuat/${id}/${period.key}`}>⬇ Xuất Excel (tất cả sổ)</a>
          <a className="btn btn-primary" href={`/in/${id}/${period.key}`} target="_blank" rel="noreferrer">🖨 In / Lưu PDF</a>
        </div>
      </div>
      {r.warnings.map((w) => <p key={w} className="rounded-md bg-warn-soft px-3 py-2 text-sm text-warn">⚠ {w}</p>)}
      <nav className="flex flex-wrap gap-1 border-b border-line">
        <Link href={`/khach-hang/${id}/so-sach?ky=${period.key}&so=${COVER_SHEET}`} className={`tab ${showCover ? "tab-active" : ""}`}>Bìa sổ</Link>
        {docs.map((d) => (
          <Link key={d.sheet} href={`/khach-hang/${id}/so-sach?ky=${period.key}&so=${encodeURIComponent(d.sheet)}`}
            className={`tab ${!showCover && d.sheet === doc?.sheet ? "tab-active" : ""}`}>{d.sheet}{d.draft ? " *" : ""}</Link>
        ))}
      </nav>
      <OtherTaxPanel customerId={id} locked={!!locked} defaultDate={period.end}
        rows={otherRows.map((o) => ({ id: o.id, date: o.date, description: o.description, kind: o.kind, qty: Number(o.qty), absoluteRate: o.absoluteRate, unitPrice: o.unitPrice, taxRate: Number(o.taxRate) }))} />
      <div className="overflow-x-auto rounded-lg border border-line bg-paper p-4">{showCover ? <CoverView cover={buildCover(bundle, docs)} /> : doc && <DocView doc={doc} />}</div>
      <p className="text-xs text-muted">* Tờ khai có bố cục mô phỏng; số liệu được tính theo tham số thuế hiệu lực ngày {bundle.period.end.split("-").reverse().join("/")}.</p>
    </div>
  );
}
