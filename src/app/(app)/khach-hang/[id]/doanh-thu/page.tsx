import Link from "next/link";
import { and, eq, gte, lte } from "drizzle-orm";
import { requireCustomer } from "@/lib/auth";
import { getCustomer } from "@/lib/customers-service";
import { getTaxParams } from "@/lib/ledger-service";
import { getDb, schema as s } from "@/db";
import { periodOptions, selectedPeriod } from "@/lib/period-options";
import { PeriodSelect } from "@/components/customer-tabs";
import { CashEntry } from "@/components/cash-revenue/cash-entry";
import { DeleteDocButton } from "@/components/documents/delete-button";
import { listCashRevenue, CASH_REVENUE_DEFAULT_DESC } from "@/lib/cash-revenue-service";
import { ledgersFor } from "@/lib/tax/household";
import { fmtMoney } from "@/lib/ui/format";
import { formatDateVN, todayVN } from "@/lib/tax/periods";

export default async function CashRevenuePage({ params, searchParams }: PageProps<"/khach-hang/[id]/doanh-thu">) {
  const id = Number((await params).id);
  await requireCustomer(id);
  const sp = await searchParams;
  const c = (await getCustomer(id))!;
  const period = selectedPeriod(c.filingFrequency, sp.ky);
  const taxParams = await getTaxParams(period.end);
  const groups = c.industryGroups.map((code) => ({ code, name: taxParams.groups.find((g) => g.code === code)?.name ?? code }));
  const entries = await listCashRevenue(id, period.start, period.end);
  const db = await getDb();
  const [locked] = await db.select().from(s.periods).where(and(eq(s.periods.customerId, id), eq(s.periods.status, "da_xong"), lte(s.periods.start, period.start), gte(s.periods.end, period.end)));
  const today = todayVN();
  const defaultDate = today >= period.start && today <= period.end ? today : period.end;
  const total = entries.reduce((a, e) => a + e.amount, 0);
  const ledgers = ledgersFor(c.taxMethod).map((l) => l.code);
  const revenueLedger = ledgers[0];
  const intoCashBook = c.taxMethod === "income";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-4">
        <PeriodSelect options={periodOptions(c.filingFrequency).map((p) => ({ key: p.key, label: p.label }))} value={period.key} />
        <span className="text-sm text-muted">Doanh thu tiền mặt kỳ này: <b className="font-mono text-ink">{fmtMoney(total)}</b> ({entries.length} khoản)</span>
        <Link className="btn btn-sm ml-auto" href={`/khach-hang/${id}/so-sach?ky=${period.key}&so=${encodeURIComponent(revenueLedger)}`}>📒 Xem sổ {revenueLedger}</Link>
      </div>

      <section className="card p-5">
        <h2 className="h2">Nhập doanh thu thu tiền mặt</h2>
        <p className="mb-4 text-sm text-muted">
          Các khoản bán hàng thu tiền mặt không xuất hóa đơn (bán lẻ hằng ngày, tổng tiền cuối ngày…). Mỗi dòng được ghi vào
          sổ doanh thu <b>{revenueLedger}</b>{intoCashBook && <> và sổ tiền mặt <b>S2e-HKD</b></>}.
          Có hóa đơn thì nhập ở tab Chứng từ để tránh ghi trùng.
        </p>
        <CashEntry customerId={id} groups={groups} defaultDate={defaultDate} minDate={period.start} maxDate={period.end} locked={!!locked} defaultDesc={CASH_REVENUE_DEFAULT_DESC} />
      </section>

      <section className="card overflow-hidden">
        <h2 className="h2 px-5 pt-4">Đã ghi trong kỳ</h2>
        <table className="tbl mt-2">
          <thead><tr><th>Ngày</th><th>Diễn giải</th><th>Nhóm ngành</th><th className="text-right">Số tiền</th><th></th></tr></thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id}>
                <td>{formatDateVN(e.date)}</td>
                <td><Link className="hover:underline" href={`/khach-hang/${id}/hoa-don/${e.id}`}>{e.description}</Link></td>
                <td className="text-sm">{e.industryGroup}</td>
                <td className="num">{fmtMoney(e.amount)}</td>
                <td className="w-16">{!locked && <DeleteDocButton customerId={id} docId={e.id} />}</td>
              </tr>
            ))}
            {entries.length === 0 && <tr><td colSpan={5} className="py-6 text-center text-muted">Chưa có khoản doanh thu tiền mặt nào trong kỳ.</td></tr>}
          </tbody>
          {entries.length > 0 && <tfoot><tr><td colSpan={3} className="text-right font-semibold">Cộng</td><td className="num font-semibold">{fmtMoney(total)}</td><td></td></tr></tfoot>}
        </table>
      </section>
    </div>
  );
}
