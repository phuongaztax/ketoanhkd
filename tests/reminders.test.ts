import { describe, it, expect, beforeAll } from "vitest";
import { and, eq } from "drizzle-orm";
import { seededDb, customerId } from "./helpers/db";
import { getDb, schema as s } from "@/db";
import { dueReminder } from "@/lib/reminders/schedule";
import { runReminders, renderTemplate, resendLog, type OutgoingMail } from "@/lib/reminders/run";

describe("lịch nhắc", () => {
  it("ngày cuối quý → lần đầu", () => {
    expect(dueReminder("2026-12-31")).toEqual({ periodKey: "2026-Q4", seq: 0 });
    expect(dueReminder("2026-03-31")).toEqual({ periodKey: "2026-Q1", seq: 0 });
    expect(dueReminder("2026-06-30")).toEqual({ periodKey: "2026-Q2", seq: 0 });
    expect(dueReminder("2026-09-30")).toEqual({ periodKey: "2026-Q3", seq: 0 });
  });
  it("mùng 5/10/15 tháng đầu quý sau → nhắc 1/2/3", () => {
    expect(dueReminder("2027-01-05")).toEqual({ periodKey: "2026-Q4", seq: 1 });
    expect(dueReminder("2027-01-10")).toEqual({ periodKey: "2026-Q4", seq: 2 });
    expect(dueReminder("2027-01-15")).toEqual({ periodKey: "2026-Q4", seq: 3 });
    expect(dueReminder("2026-07-10")).toEqual({ periodKey: "2026-Q2", seq: 2 });
  });
  it("ngày khác → null", () => {
    for (const d of ["2027-01-06", "2026-12-30", "2027-02-05", "2026-05-15", "2026-12-20"]) expect(dueReminder(d)).toBeNull();
  });
});

describe("renderTemplate", () => {
  it("thay biến, giữ nguyên biến lạ", () => {
    expect(renderTemplate("Chào {ten_khach} {ky} {la}", { ten_khach: "A", ky: "Quý 4/2026" })).toBe("Chào A Quý 4/2026 {la}");
  });
});

describe("runReminders", () => {
  const sent: OutgoingMail[] = [];
  const send = async (m: OutgoingMail) => { sent.push(m); };
  beforeAll(async () => { await seededDb(); }, 60000);

  it("31/12/2026: chỉ gửi khách chưa nhận chứng từ Q4 (KH01), chạy lại không gửi trùng", async () => {
    const r1 = await runReminders("2026-12-31", { send });
    expect(r1.due).toEqual({ periodKey: "2026-Q4", seq: 0 });
    expect(r1.sent).toBe(1);
    expect(sent).toHaveLength(1);
    expect(sent[0].subject).toContain("Quý 4/2026");
    expect(sent[0].text).toContain("Quý 4/2026");
    const r2 = await runReminders("2026-12-31", { send });
    expect(r2.sent).toBe(0);
    expect(sent).toHaveLength(1);
    const db = await getDb();
    const logs = await db.select().from(s.emailLogs).where(and(eq(s.emailLogs.customerId, await customerId("KH01")), eq(s.emailLogs.periodKey, "2026-Q4")));
    expect(logs.map((l) => [l.seq, l.status])).toEqual([[0, "sent"]]);
  });

  it("đã nhận chứng từ → dừng nhắc; tắt nhắc → bỏ qua", async () => {
    const db = await getDb();
    const kh01 = await customerId("KH01");
    await db.update(s.customers).set({ remindersEnabled: false }).where(eq(s.customers.id, kh01));
    const r = await runReminders("2027-01-05", { send });
    expect(r.sent).toBe(0);
    await db.update(s.customers).set({ remindersEnabled: true }).where(eq(s.customers.id, kh01));
    await db.insert(s.docReceipts).values({ customerId: kh01, quarterKey: "2026-Q4" });
    const r2 = await runReminders("2027-01-10", { send });
    expect(r2.sent).toBe(0);
    expect(sent).toHaveLength(1);
  });

  it("chạy thử (dryRun) không gửi, không ghi nhật ký", async () => {
    const db = await getDb();
    await db.delete(s.docReceipts).where(eq(s.docReceipts.quarterKey, "2026-Q4"));
    const r = await runReminders("2027-01-15", { send, dryRun: true });
    expect(r.planned.length).toBe(3);
    expect(r.planned[0].text).toContain("nhắc lần 3");
    expect(sent).toHaveLength(1);
    const logs = await db.select().from(s.emailLogs).where(eq(s.emailLogs.seq, 3));
    expect(logs).toHaveLength(0);
  });

  it("lỗi gửi → ghi failed, không ném lỗi", async () => {
    const r = await runReminders("2027-01-15", { send: async () => { throw new Error("SMTP down"); } });
    expect(r.failed).toBe(3);
    const db = await getDb();
    const logs = await db.select().from(s.emailLogs).where(eq(s.emailLogs.seq, 3));
    expect(logs.every((l) => l.status === "failed" && l.error === "SMTP down")).toBe(true);
  });

  it("gửi lại email lỗi → sent", async () => {
    const db = await getDb();
    const [log] = await db.select().from(s.emailLogs).where(and(eq(s.emailLogs.seq, 3), eq(s.emailLogs.customerId, await customerId("KH02"))));
    const got: OutgoingMail[] = [];
    const r = await resendLog(log.id, async (m) => { got.push(m); });
    expect(r).toEqual({ ok: true });
    expect(got[0].subject).toContain("Nhắc lần 3");
    const [after] = await db.select().from(s.emailLogs).where(eq(s.emailLogs.id, log.id));
    expect(after.status).toBe("sent");
    expect(await resendLog(log.id, async () => {})).toEqual({ ok: false, error: "Email này đã gửi thành công" });
  });
});
