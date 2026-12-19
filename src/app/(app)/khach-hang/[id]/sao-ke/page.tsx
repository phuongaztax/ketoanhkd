import { and, eq, gte, lte, isNull, or, desc } from "drizzle-orm";
import { requireCustomer } from "@/lib/auth";
import { getCustomer } from "@/lib/customers-service";
import { getDb, schema as s } from "@/db";
import { periodOptions, selectedPeriod } from "@/lib/period-options";
import { PeriodSelect } from "@/components/customer-tabs";
import { StatementUpload } from "@/components/bank/statement-upload";
import { TxnTable } from "@/components/bank/txn-table";
import { listTransactions } from "@/lib/bank/service";
import { docOptions } from "@/lib/doc-options";
import { fmtMoney } from "@/lib/ui/format";

export default async function BankPage({ params, searchParams }: PageProps<"/khach-hang/[id]/sao-ke">) {
  const id = Number((await params).id);
  await requireCustomer(id);
  const c = (await getCustomer(id))!;
  const period = selectedPeriod(c.filingFrequency, (await searchParams).ky);
  const db = await getDb();
  const accounts = await db.select().from(s.bankAccounts).where(eq(s.bankAccounts.customerId, id));
  const txns = await listTransactions(id, period.start, period.end);
  const rules = await db.select({ c: s.categoryRules.category }).from(s.categoryRules).where(or(isNull(s.categoryRules.customerId), eq(s.categoryRules.customerId, id)));
  const statements = await db.select().from(s.bankStatements).where(eq(s.bankStatements.customerId, id)).orderBy(desc(s.bankStatements.createdAt)).limit(10);
  const [locked] = await db.select().from(s.periods).where(and(eq(s.periods.customerId, id), eq(s.periods.status, "da_xong"), lte(s.periods.start, period.start), gte(s.periods.end, period.end)));
  const opts = await docOptions(id);
  const inc = txns.filter((t) => t.includeInRevenue && t.approved).reduce((a, t) => a + t.amountIn, 0);
  const pendingCount = txns.filter((t) => !t.approved).length;
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-4">
        <PeriodSelect options={periodOptions(c.filingFrequency).map((p) => ({ key: p.key, label: p.label }))} value={period.key} />
        <span className="text-sm text-muted">{txns.length} giao dịch · {pendingCount} chờ duyệt · doanh thu từ sao kê (đã duyệt): <b className="font-mono text-ink">{fmtMoney(inc)}</b></span>
      </div>
      <p className="rounded-md border border-line bg-white px-3 py-2 text-xs text-muted">
        Doanh thu trên sổ = hóa đơn bán ra + giao dịch tiền vào <b>đã duyệt</b> và bật <b>“Đưa vào sổ doanh thu”</b> (mặc định tắt). Giao dịch đã duyệt cũng dùng cho sổ tiền S2e của tài khoản.
      </p>
      {locked ? <p className="rounded-md bg-warn-soft px-3 py-2 text-sm text-warn">{period.label} đã khóa.</p> : <StatementUpload customerId={id} accounts={accounts} />}
      <TxnTable customerId={id} locked={!!locked} groups={opts.groups} categories={[...new Set(rules.map((r) => r.c))]}
        rows={txns.map((t) => ({ ...t, account: accounts.find((a) => a.id === t.bankAccountId)?.code ?? "" }))} />
      {statements.length > 0 && (
        <section className="card p-4">
          <h3 className="h2 mb-2 text-sm">File sao kê đã nhập gần đây</h3>
          <ul className="space-y-1 text-xs text-muted">{statements.map((st) => <li key={st.id}>{st.createdAt.toLocaleString("vi-VN")} · {st.fileName} · {accounts.find((a) => a.id === st.bankAccountId)?.code} · {st.fromDate?.split("-").reverse().join("/")} → {st.toDate?.split("-").reverse().join("/")}</li>)}</ul>
        </section>
      )}
    </div>
  );
}
