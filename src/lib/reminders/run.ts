import { and, eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { parseKey, formatDateVN } from "@/lib/tax/periods";
import { audit } from "@/lib/access";
import { sendMail, smtpConfigured, type OutgoingMail } from "@/lib/mail";
import { dueReminder, sendDeadline, type DueReminder } from "./schedule";

export type { OutgoingMail };
export type PlannedMail = OutgoingMail & { customerId: number; customerName: string };
export type RunResult = { due: DueReminder | null; sent: number; logged: number; skipped: number; failed: number; planned: PlannedMail[] };
export type RunOptions = { send?: (m: OutgoingMail) => Promise<void>; dryRun?: boolean; includeLogged?: boolean };

export function renderTemplate(tpl: string, vars: Record<string, string>): string {
  return tpl.replace(/\{([a-z_]+)\}/g, (all, k: string) => (k in vars ? vars[k] : all));
}

function docList(c: typeof s.customers.$inferSelect, hasBank: boolean): string {
  const items = ["- Hóa đơn bán ra (bản PDF/XML hoặc file Excel tải từ cổng hóa đơn điện tử)"];
  if (c.taxMethod === "income") items.push("- Hóa đơn mua vào, chứng từ chi phí (tiền thuê, điện nước, lương, …)", "- Phiếu nhập/xuất kho (nếu có hàng tồn kho)");
  if (hasBank) items.push("- Sao kê tất cả tài khoản ngân hàng dùng cho kinh doanh trong kỳ");
  items.push("- Chứng từ thu/chi tiền mặt khác (nếu có)");
  return items.join("\n");
}

/**
 * Gửi email nhắc của ngày `today` (YYYY-MM-DD, giờ VN).
 * Chống gửi trùng bằng unique (khách, kỳ, lần) trên email_logs: ghi "sending" trước rồi mới gửi.
 */
export async function runReminders(today: string, opts: RunOptions = {}): Promise<RunResult> {
  const due = dueReminder(today);
  const res: RunResult = { due, sent: 0, logged: 0, skipped: 0, failed: 0, planned: [] };
  if (!due) return res;
  const db = await getDb();
  const period = parseKey(due.periodKey);
  const [tpl] = await db.select().from(s.emailTemplates).where(eq(s.emailTemplates.key, due.seq === 0 ? "first" : "reminder"));
  if (!tpl) throw new Error("Thiếu mẫu email");
  const rows = await db.select({ c: s.customers, u: s.users }).from(s.customers).leftJoin(s.users, eq(s.users.id, s.customers.assignedUserId)).where(eq(s.customers.active, true));
  const receipts = await db.select().from(s.docReceipts).where(eq(s.docReceipts.quarterKey, due.periodKey));
  const banks = await db.select({ cid: s.bankAccounts.customerId }).from(s.bankAccounts);
  const send = opts.send ?? (smtpConfigured() ? sendMail : null);

  for (const { c, u } of rows) {
    const emails = c.emails.filter((e) => e.trim());
    if (!c.remindersEnabled || emails.length === 0 || receipts.some((r) => r.customerId === c.id)) { res.skipped++; continue; }
    const vars = {
      ten_khach: c.name, mst: c.taxCode, ky: period.label, lan_nhac: String(due.seq),
      han_gui: formatDateVN(sendDeadline(due.periodKey)), danh_sach_chung_tu: docList(c, banks.some((b) => b.cid === c.id)),
      nhan_vien: u?.name ?? "", sdt_nhan_vien: u?.phone ?? "",
    };
    const mail: PlannedMail = { customerId: c.id, customerName: c.name, to: emails, subject: renderTemplate(tpl.subject, vars), text: renderTemplate(tpl.body, vars) };
    if (opts.dryRun) {
      if (opts.includeLogged) { res.planned.push(mail); continue; }
      const [already] = await db.select().from(s.emailLogs).where(and(eq(s.emailLogs.customerId, c.id), eq(s.emailLogs.periodKey, due.periodKey), eq(s.emailLogs.seq, due.seq)));
      if (already) res.skipped++; else res.planned.push(mail);
      continue;
    }
    const [log] = await db.insert(s.emailLogs).values({ customerId: c.id, periodKey: due.periodKey, seq: due.seq, runDate: today, recipients: emails.join(", "), subject: mail.subject, status: "sending" })
      .onConflictDoNothing().returning();
    if (!log) { res.skipped++; continue; } // đã gửi trong lần chạy trước
    if (!send) {
      await db.update(s.emailLogs).set({ status: "logged" }).where(eq(s.emailLogs.id, log.id));
      res.logged++;
      continue;
    }
    try {
      await send(mail);
      await db.update(s.emailLogs).set({ status: "sent" }).where(eq(s.emailLogs.id, log.id));
      res.sent++;
    } catch (e) {
      await db.update(s.emailLogs).set({ status: "failed", error: e instanceof Error ? e.message : String(e) }).where(eq(s.emailLogs.id, log.id));
      res.failed++;
    }
  }
  if (!opts.dryRun) await audit(null, "reminder_run", "reminders", today, { due, sent: res.sent, logged: res.logged, skipped: res.skipped, failed: res.failed });
  return res;
}

/** Gửi lại một email trong nhật ký (lỗi / chỉ ghi log / kẹt "sending") theo mẫu hiện tại. */
export async function resendLog(logId: number, send: ((m: OutgoingMail) => Promise<void>) | null = smtpConfigured() ? sendMail : null): Promise<{ ok: boolean; error?: string }> {
  const db = await getDb();
  const [log] = await db.select().from(s.emailLogs).where(eq(s.emailLogs.id, logId));
  if (!log) return { ok: false, error: "Không tìm thấy" };
  if (log.status === "sent") return { ok: false, error: "Email này đã gửi thành công" };
  if (!send) return { ok: false, error: "Chưa cấu hình SMTP (SMTP_HOST) nên không gửi được" };
  const preview = await previewFor(log.customerId, log.periodKey, log.seq as 0 | 1 | 2 | 3);
  if (!preview) return { ok: false, error: "Khách không còn nhận nhắc (đã nhận chứng từ / tắt nhắc / không có email)" };
  try {
    await send(preview);
    await db.update(s.emailLogs).set({ status: "sent", error: null, recipients: preview.to.join(", "), subject: preview.subject }).where(eq(s.emailLogs.id, logId));
    return { ok: true };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await db.update(s.emailLogs).set({ status: "failed", error: msg }).where(eq(s.emailLogs.id, logId));
    return { ok: false, error: msg };
  }
}

async function previewFor(customerId: number, periodKey: string, seq: 0 | 1 | 2 | 3): Promise<PlannedMail | null> {
  // Dựng lại ngày tương ứng với (kỳ, lần) rồi chạy thử để lấy nội dung.
  const y = +periodKey.slice(0, 4), q = +periodKey.slice(-1);
  const day = seq === 0
    ? `${y}-${["03-31", "06-30", "09-30", "12-31"][q - 1]}`
    : q === 4 ? `${y + 1}-01-${["05", "10", "15"][seq - 1]}` : `${y}-${String(q * 3 + 1).padStart(2, "0")}-${["05", "10", "15"][seq - 1]}`;
  const r = await runReminders(day, { dryRun: true, includeLogged: true });
  return r.planned.find((p) => p.customerId === customerId) ?? null;
}
