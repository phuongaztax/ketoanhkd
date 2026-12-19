import { desc, eq, and } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { ActionForm } from "@/components/action-form";
import { saveTemplateAction, resendAction } from "@/app/actions/admin";
import { smtpConfigured } from "@/lib/mail";
import { todayVN } from "@/lib/tax/periods";
import { DryRun } from "./dry-run";

const VARS: [string, string][] = [
  ["{ten_khach}", "Tên hộ kinh doanh"], ["{mst}", "Mã số thuế"], ["{ky}", "Kỳ, VD: Quý 4/2026"], ["{lan_nhac}", "Lần nhắc 1/2/3"],
  ["{han_gui}", "Hạn gửi chứng từ (ngày 15 tháng đầu quý sau)"], ["{danh_sach_chung_tu}", "Danh sách chứng từ cần gửi (theo phương pháp thuế của khách)"],
  ["{nhan_vien}", "Nhân viên phụ trách"], ["{sdt_nhan_vien}", "SĐT nhân viên phụ trách"],
];
const STATUS: Record<string, [string, string]> = {
  sent: ["Đã gửi", "bg-brand-soft text-brand"], logged: ["Chỉ ghi log (chưa cấu hình SMTP)", "bg-paper text-muted"],
  failed: ["Lỗi", "bg-danger-soft text-danger"], sending: ["Đang gửi", "bg-warn-soft text-warn"],
};

export default async function EmailPage() {
  const db = await getDb();
  const templates = await db.select().from(s.emailTemplates);
  const logs = await db.select({ l: s.emailLogs, c: s.customers }).from(s.emailLogs).innerJoin(s.customers, eq(s.customers.id, s.emailLogs.customerId)).orderBy(desc(s.emailLogs.createdAt)).limit(100);
  const runs = await db.select().from(s.auditLogs).where(and(eq(s.auditLogs.action, "reminder_run"))).orderBy(desc(s.auditLogs.createdAt)).limit(10);
  const smtp = smtpConfigured();
  return (
    <div className="space-y-5">
      <h1 className="h1">Email nhắc khách</h1>
      <div className={`rounded-md px-3 py-2 text-sm ${smtp ? "bg-brand-soft text-brand" : "bg-warn-soft text-warn"}`}>
        {smtp ? "SMTP đã cấu hình — email được gửi thật." : "Chưa cấu hình SMTP (SMTP_HOST trong .env): email chỉ được ghi vào nhật ký, không gửi ra ngoài."}
        {" "}Lịch: ngày cuối quý (lần đầu) và mùng 5, 10, 15 tháng đầu quý sau (nhắc 1–3), khoảng 8:00. Không gửi bù ngày bị lỡ.
      </div>

      <div className="grid grid-cols-[1fr_20rem] gap-5">
        <div className="space-y-5">
          {(["first", "reminder"] as const).map((key) => {
            const t = templates.find((x) => x.key === key);
            return (
              <section key={key} className="card p-5">
                <h2 className="h2 mb-3">{key === "first" ? "Mẫu gửi lần đầu (ngày cuối quý)" : "Mẫu nhắc lại (mùng 5, 10, 15)"}</h2>
                <ActionForm action={saveTemplateAction} className="space-y-3">
                  <input type="hidden" name="key" value={key} />
                  <div><label className="label">Tiêu đề</label><input className="input" name="subject" defaultValue={t?.subject} required /></div>
                  <div><label className="label">Nội dung</label><textarea className="input min-h-56 font-mono text-xs" name="body" defaultValue={t?.body} required /></div>
                  <button className="btn btn-primary">Lưu mẫu</button>
                </ActionForm>
              </section>
            );
          })}
        </div>
        <aside className="card h-fit p-4 text-sm">
          <h3 className="mb-2 font-semibold">Biến dùng trong mẫu</h3>
          <dl className="space-y-1.5">{VARS.map(([k, v]) => <div key={k}><dt className="font-mono text-xs text-brand">{k}</dt><dd className="text-xs text-muted">{v}</dd></div>)}</dl>
        </aside>
      </div>

      <section className="card p-5">
        <h2 className="h2 mb-3">Chạy thử</h2>
        <DryRun defaultDate={todayVN()} />
      </section>

      <section className="card overflow-hidden">
        <h2 className="h2 px-5 pt-4">Nhật ký gửi</h2>
        <table className="tbl mt-2">
          <thead><tr><th>Thời điểm</th><th>Khách</th><th>Kỳ</th><th>Lần</th><th>Người nhận</th><th>Tiêu đề</th><th>Kết quả</th><th /></tr></thead>
          <tbody>
            {logs.map(({ l, c }) => (
              <tr key={l.id}>
                <td className="whitespace-nowrap text-xs">{l.createdAt.toLocaleString("vi-VN")}</td>
                <td>{c.name}</td>
                <td className="font-mono text-xs">{l.periodKey}</td>
                <td>{l.seq === 0 ? "Đầu" : `Nhắc ${l.seq}`}</td>
                <td className="text-xs">{l.recipients}</td>
                <td className="text-xs">{l.subject}</td>
                <td><span className={`badge ${STATUS[l.status][1]}`}>{STATUS[l.status][0]}</span>{l.error && <p className="text-xs text-danger">{l.error}</p>}</td>
                <td>{l.status !== "sent" && (
                  <ActionForm action={resendAction}><input type="hidden" name="logId" value={l.id} /><button className="btn btn-sm">Gửi lại</button></ActionForm>
                )}</td>
              </tr>
            ))}
            {logs.length === 0 && <tr><td colSpan={8} className="py-6 text-center text-muted">Chưa có email nào.</td></tr>}
          </tbody>
        </table>
      </section>

      <section className="card p-5 text-sm">
        <h2 className="h2 mb-2">Các lần chạy tự động gần đây</h2>
        {runs.length === 0 ? <p className="text-muted">Chưa có lần chạy nào. Bộ hẹn giờ cần gọi <code>GET /api/cron/reminders</code> mỗi ngày với header <code>Authorization: Bearer CRON_SECRET</code>.</p> : (
          <ul className="space-y-1 text-xs">{runs.map((r) => {
            const d = r.data as { due: { periodKey: string; seq: number } | null; sent: number; logged: number; skipped: number; failed: number };
            return <li key={r.id}>{r.createdAt.toLocaleString("vi-VN")} · ngày {r.entityId} · {d.due ? `${d.due.periodKey} lần ${d.due.seq}: gửi ${d.sent}, ghi log ${d.logged}, lỗi ${d.failed}, bỏ qua ${d.skipped}` : "không có lịch"}</li>;
          })}</ul>
        )}
      </section>
    </div>
  );
}
