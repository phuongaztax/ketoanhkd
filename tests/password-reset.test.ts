import { describe, it, expect, beforeAll } from "vitest";
import { eq } from "drizzle-orm";
import { seededDb } from "./helpers/db";
import { getDb, schema as s } from "@/db";
import { verifyLogin, createSession, userFromToken } from "@/lib/auth-core";
import { requestPasswordReset, resetPasswordWithToken } from "@/lib/password-reset";
import type { OutgoingMail } from "@/lib/mail";

const sent: OutgoingMail[] = [];
const send = async (m: OutgoingMail) => { sent.push(m); };
const tokenOf = (m: OutgoingMail) => /token=([A-Za-z0-9_-]+)/.exec(m.text)![1];

beforeAll(async () => { await seededDb(); }, 60000);

describe("quên mật khẩu", () => {
  it("email không tồn tại → không gửi gì, không báo lỗi", async () => {
    await requestPasswordReset("khongco@x.vn", "http://localhost:3000", send);
    expect(sent).toHaveLength(0);
  });
  it("gửi liên kết; đặt lại được một lần; phiên cũ bị hủy", async () => {
    const db = await getDb();
    const [lan] = await db.select().from(s.users).where(eq(s.users.email, "lan@ketoanhkd.local"));
    const { token: session } = await createSession(lan.id);
    await requestPasswordReset("LAN@ketoanhkd.local", "http://localhost:3000", send);
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toEqual(["lan@ketoanhkd.local"]);
    expect(sent[0].text).toContain("http://localhost:3000/dat-lai-mat-khau?token=");
    const t = tokenOf(sent[0]);
    await expect(resetPasswordWithToken(t, "123")).rejects.toThrow(/8 ký tự/);
    await resetPasswordWithToken(t, "LanMoi@2027");
    expect(await verifyLogin("lan@ketoanhkd.local", "LanMoi@2027")).not.toBeNull();
    expect(await userFromToken(session)).toBeNull();
    await expect(resetPasswordWithToken(t, "LanMoi@2028")).rejects.toThrow(/hết hạn|không hợp lệ/);
  });
  it("token hết hạn bị từ chối; tài khoản bị khóa không nhận liên kết", async () => {
    const db = await getDb();
    await requestPasswordReset("hung@ketoanhkd.local", "http://x", send);
    const t = tokenOf(sent.at(-1)!);
    await db.update(s.passwordResets).set({ expiresAt: new Date(Date.now() - 1000) });
    await expect(resetPasswordWithToken(t, "HungMoi@2027")).rejects.toThrow(/hết hạn|không hợp lệ/);
    await db.update(s.users).set({ active: false }).where(eq(s.users.email, "hung@ketoanhkd.local"));
    const before = sent.length;
    await requestPasswordReset("hung@ketoanhkd.local", "http://x", send);
    expect(sent.length).toBe(before);
  });
});
