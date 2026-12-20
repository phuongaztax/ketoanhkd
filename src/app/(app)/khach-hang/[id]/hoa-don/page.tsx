import Link from "next/link";
import { and, eq, gte, lte, asc } from "drizzle-orm";
import { requireCustomer } from "@/lib/auth";
import { getCustomer } from "@/lib/customers-service";
import { getDb, schema as s } from "@/db";
import { periodOptions, selectedPeriod } from "@/lib/period-options";
import { PeriodSelect } from "@/components/customer-tabs";
import { ImportPanel } from "@/components/documents/import-panel";
import { DeleteDocButton } from "@/components/documents/delete-button";
import { docOptions } from "@/lib/doc-options";
import { fmtMoney } from "@/lib/ui/format";
import { formatDateVN } from "@/lib/tax/periods";

const KIND_TABS = [["", "Tất cả"], ["sale", "Bán ra"], ["purchase", "Mua vào"], ["other", "Chứng từ khác"]] as const;
const SOURCE: Record<string, string> = { excel: "Excel", xml: "XML", pdf: "PDF (AI)", manual: "Nhập tay", seed: "Mẫu" };

export default async function DocumentsPage({ params, searchParams }: PageProps<"/khach-hang/[id]/hoa-don">) {
  const id = Number((await params).id);
  await requireCustomer(id);
  const sp = await searchParams;
  const c = (await getCustomer(id))!;
  const period = selectedPeriod(c.filingFrequency, sp.ky);
  const kind = String(sp.loai ?? "");
  const db = await getDb();
  const all = await db.select().from(s.documents)
    .where(and(eq(s.documents.customerId, id), gte(s.documents.date, period.start), lte(s.documents.date, period.end)))
    .orderBy(asc(s.documents.date), asc(s.documents.id));
  const docs = kind ? all.filter((d) => d.kind === kind) : all;
  const [locked] = await db.select().from(s.periods).where(and(eq(s.periods.customerId, id), eq(s.periods.status, "da_xong"), lte(s.periods.start, period.start), gte(s.periods.end, period.end)));
  const banks = await db.select().from(s.bankAccounts).where(eq(s.bankAccounts.customerId, id));
  const payLabel = (p: string) => (p === "cash" ? "Tiền mặt" : p === "none" ? "—" : banks.find((b) => `bank:${b.id}` === p)?.code ?? p);
  const rev = all.filter((d) => d.direction === "revenue").reduce((a, d) => a + d.total, 0);
  const exp = all.filter((d) => d.direction === "expense").reduce((a, d) => a + d.total, 0);
  const qs = (k: string) => `?ky=${period.key}${k ? `&loai=${k}` : ""}`;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-4">
        <PeriodSelect options={periodOptions(c.filingFrequency).map((p) => ({ key: p.key, label: p.label }))} value={period.key} />
        <span className="text-sm text-muted">Doanh thu: <b className="font-mono text-ink">{fmtMoney(rev)}</b> · Chi: <b className="font-mono text-ink">{fmtMoney(exp)}</b></span>
      </div>
      {locked ? <p className="rounded-md bg-warn-soft px-3 py-2 text-sm text-warn">{period.label} đã &ldquo;Đã xong&rdquo; và bị khóa — không thêm/sửa chứng từ được.</p> : <ImportPanel customerId={id} options={await docOptions(id)} />}

      <section className="card overflow-hidden">
        <div className="flex gap-1 border-b border-line px-3">
          {KIND_TABS.map(([k, label]) => (
            <Link key={k} href={qs(k)} className={`tab ${kind === k ? "tab-active" : ""}`}>{label} ({k ? all.filter((d) => d.kind === k).length : all.length})</Link>
          ))}
        </div>
        <table className="tbl">
          <thead><tr><th>Ngày</th><th>Ký hiệu - Số</th><th>Đối tác</th><th>Diễn giải</th><th>Nhóm/KM</th><th>TT qua</th><th className="text-right">Tiền hàng</th><th className="text-right">Thuế</th><th className="text-right">Tổng</th><th>Nguồn</th><th></th></tr></thead>
          <tbody>
            {docs.map((d) => (
              <tr key={d.id}>
                <td className="whitespace-nowrap">{formatDateVN(d.date)}</td>
                <td className="font-mono text-xs">{[d.series, d.number].filter(Boolean).join("-")}</td>
                <td className="text-xs">{d.kind === "sale" ? d.buyerName : d.sellerName}</td>
                <td className="text-xs">{d.description}</td>
                <td className="text-xs">{d.direction === "revenue" ? <span className="badge bg-brand-soft text-brand">{d.industryGroup}</span> : d.costCategory ? <span className="badge bg-paper">{d.costCategory}</span> : <span className="badge bg-warn-soft text-warn">chưa PL</span>}</td>
                <td className="text-xs">{payLabel(d.paymentMethod)}</td>
                <td className="num">{fmtMoney(d.subtotal)}</td><td className="num">{fmtMoney(d.vat)}</td><td className="num font-medium">{fmtMoney(d.total)}</td>
                <td className="text-xs text-muted">{SOURCE[d.source]}</td>
                <td className="whitespace-nowrap text-right">
                  <Link className="btn btn-sm" href={`/khach-hang/${id}/hoa-don/${d.id}?ky=${period.key}`}>{locked ? "Xem" : "Sửa"}</Link>{" "}
                  {!locked && <DeleteDocButton customerId={id} docId={d.id} />}
                </td>
              </tr>
            ))}
            {docs.length === 0 && <tr><td colSpan={11} className="py-8 text-center text-muted">Chưa có chứng từ trong {period.label}.</td></tr>}
          </tbody>
        </table>
      </section>
    </div>
  );
}
