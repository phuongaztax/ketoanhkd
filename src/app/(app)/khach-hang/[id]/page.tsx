import { and, desc, eq } from "drizzle-orm";
import { requireCustomer } from "@/lib/auth";
import { getCustomer } from "@/lib/customers-service";
import { getDb, schema as s } from "@/db";
import { getLedgers } from "@/lib/ledger-service";
import { periodOptions, selectedPeriod } from "@/lib/period-options";
import { filingDeadline, formatDateVN, daysBetween, todayVN, periodRange } from "@/lib/tax/periods";
import { currentFilingPeriod } from "@/lib/periods-service";
import { PeriodSelect } from "@/components/customer-tabs";
import { ActionForm } from "@/components/action-form";
import { changePeriodStatus, toggleReceived } from "@/app/actions/customers";
import { STATUS_LABEL, STATUS_CLASS, fmtMoney } from "@/lib/ui/format";

export default async function OverviewPage({ params, searchParams }: PageProps<"/khach-hang/[id]">) {
  const id = Number((await params).id);
  const user = await requireCustomer(id);
  const c = (await getCustomer(id))!;
  const period = selectedPeriod(c.filingFrequency, (await searchParams).ky);
  const db = await getDb();
  const [stored] = await db.select().from(s.periods).where(and(eq(s.periods.customerId, id), eq(s.periods.key, period.key)));
  const status = stored?.status ?? "chua_nhan";
  const { result } = await getLedgers(id, period.key);
  const deadline = filingDeadline(period);
  const today = todayVN();
  const revenue = result.s1a?.total ?? (result.s2a ?? result.s2b)!.groups.reduce((a, g) => a + g.revenue, 0);

  const curQ = currentFilingPeriod("quarter", today);
  const qy = +curQ.key.slice(0, 4), qi = +curQ.key.slice(-1);
  const quarters = [0, 1, 2, 3].map((k) => { const idx = qi - k; return idx >= 1 ? periodRange("Q", qy, idx) : periodRange("Q", qy - 1, idx + 4); });
  const receipts = await db.select().from(s.docReceipts).where(eq(s.docReceipts.customerId, id));
  const logs = await db.select().from(s.emailLogs).where(eq(s.emailLogs.customerId, id)).orderBy(desc(s.emailLogs.createdAt)).limit(20);
  const myHistory = stored
    ? await db.select({ a: s.auditLogs, u: s.users }).from(s.auditLogs).leftJoin(s.users, eq(s.users.id, s.auditLogs.userId))
      .where(and(eq(s.auditLogs.entity, "period"), eq(s.auditLogs.entityId, String(stored.id)))).orderBy(desc(s.auditLogs.createdAt)).limit(50)
    : [];

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <PeriodSelect options={periodOptions(c.filingFrequency).map((p) => ({ key: p.key, label: p.label }))} value={period.key} />
        <span className="text-sm text-muted">Hạn nộp tờ khai: <b className="text-ink">{formatDateVN(deadline)}</b> ({daysBetween(today, deadline)} ngày)</span>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <Kpi label="Doanh thu trong kỳ" value={fmtMoney(revenue)} />
        <Kpi label="Thuế GTGT" value={fmtMoney(result.vatTotal)} />
        <Kpi label="Thuế TNCN" value={fmtMoney(result.pitTotal)} />
        <Kpi label="Tổng thuế phải nộp" value={fmtMoney(result.taxTotal)} strong />
      </div>
      {result.warnings.map((w) => <p key={w} className="rounded-md bg-warn-soft px-3 py-2 text-sm text-warn">⚠ {w}</p>)}

      <div className="grid grid-cols-2 gap-5">
        <section className="card p-5">
          <h2 className="h2 mb-3">Trạng thái {period.label}</h2>
          <span className={`badge ${STATUS_CLASS[status]}`}>{STATUS_LABEL[status]}</span>
          <ActionForm action={changePeriodStatus} className="mt-4 space-y-3">
            <input type="hidden" name="customerId" value={id} />
            <input type="hidden" name="periodKey" value={period.key} />
            <div className="flex gap-2">
              <select name="status" defaultValue={status} className="input">
                {Object.entries(STATUS_LABEL).map(([k, v]) => (
                  <option key={k} value={k} disabled={k === "da_xong" && user.role !== "admin" && status !== "da_xong"}>
                    {v}{k === "da_xong" && user.role !== "admin" && status !== "da_xong" ? " (quản trị khóa sổ)" : ""}
                  </option>
                ))}
              </select>
              <button className="btn btn-primary shrink-0">Cập nhật</button>
            </div>
            {status === "da_xong" && (
              user.role === "admin"
                ? <input name="reason" className="input" placeholder="Lý do mở lại kỳ (bắt buộc khi mở lại)" />
                : <p className="text-xs text-muted">Kỳ đã khóa. Chỉ quản trị mở lại được.</p>
            )}
          </ActionForm>
          {myHistory.length > 0 && (
            <ul className="mt-4 space-y-1 border-t border-line pt-3 text-xs text-muted">
              {myHistory.slice(0, 6).map(({ a, u }) => {
                const d = a.data as { from?: string; to?: string; reason?: string } | null;
                return <li key={a.id}>{a.createdAt.toLocaleString("vi-VN")} · {u?.name}: {a.action === "reopen_period" ? `mở lại kỳ — ${d?.reason}` : `${STATUS_LABEL[d?.from ?? ""] ?? d?.from} → ${STATUS_LABEL[d?.to ?? ""] ?? d?.to}`}</li>;
              })}
            </ul>
          )}
        </section>

        <section className="card p-5">
          <h2 className="h2 mb-1">Chứng từ theo quý</h2>
          <p className="mb-3 text-xs text-muted">Đánh dấu &ldquo;Đã nhận&rdquo; sẽ dừng các email nhắc còn lại của quý đó. {c.remindersEnabled ? "" : "Email nhắc đang TẮT cho khách này."}</p>
          <table className="tbl">
            <tbody>
              {quarters.map((q) => {
                const r = receipts.find((x) => x.quarterKey === q.key);
                return (
                  <tr key={q.key}>
                    <td>{q.label}</td>
                    <td>{r ? <span className="badge bg-brand-soft text-brand">Đã nhận {r.receivedAt.toLocaleDateString("vi-VN")}</span> : <span className="badge bg-danger-soft text-danger">Chưa nhận</span>}</td>
                    <td className="text-right">
                      <form action={toggleReceived}>
                        <input type="hidden" name="customerId" value={id} /><input type="hidden" name="quarterKey" value={q.key} />
                        <input type="hidden" name="received" value={r ? "0" : "1"} />
                        <button className="btn btn-sm">{r ? "Bỏ đánh dấu" : "Đánh dấu đã nhận"}</button>
                      </form>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      </div>

      <section className="card p-5">
        <h2 className="h2 mb-3">Email nhắc đã gửi</h2>
        {logs.length === 0 ? <p className="text-sm text-muted">Chưa có email nào.</p> : (
          <table className="tbl">
            <thead><tr><th>Thời điểm</th><th>Quý</th><th>Lần</th><th>Người nhận</th><th>Tiêu đề</th><th>Kết quả</th></tr></thead>
            <tbody>{logs.map((l) => (
              <tr key={l.id}><td>{l.createdAt.toLocaleString("vi-VN")}</td><td>{l.periodKey}</td><td>{l.seq === 0 ? "Gửi đầu" : `Nhắc ${l.seq}`}</td><td className="text-xs">{l.recipients}</td><td className="text-xs">{l.subject}</td>
                <td>{l.status === "sent" ? <span className="badge bg-brand-soft text-brand">Đã gửi</span> : l.status === "logged" ? <span className="badge bg-warn-soft text-warn">Ghi log (chưa cấu hình SMTP)</span> : <span className="badge bg-danger-soft text-danger" title={l.error ?? ""}>Lỗi</span>}</td></tr>
            ))}</tbody>
          </table>
        )}
      </section>
    </div>
  );
}

function Kpi({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return <div className={`card p-4 ${strong ? "border-brand" : ""}`}><div className="text-xs text-muted">{label}</div><div className={`mt-1 font-mono text-xl font-semibold ${strong ? "text-brand" : ""}`}>{value}</div></div>;
}
