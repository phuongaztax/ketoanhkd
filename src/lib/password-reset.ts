import crypto from "node:crypto";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { hashPassword } from "@/lib/auth-core";
import type { OutgoingMail } from "@/lib/mail";

const TTL_MS = 60 * 60 * 1000; // 1 giờ
const sha = (t: string) => crypto.createHash("sha256").update(t).digest("hex");

/** Luôn "thành công" với người gọi để không lộ email nào có tài khoản. */
export async function requestPasswordReset(email: string, baseUrl: string, send: (m: OutgoingMail) => Promise<void>): Promise<void> {
  const db = await getDb();
  const [u] = await db.select().from(s.users).where(sql`lower(${s.users.email}) = ${email.trim().toLowerCase()}`);
  if (!u || !u.active) return;
  const token = crypto.randomBytes(32).toString("base64url");
  await db.insert(s.passwordResets).values({ tokenHash: sha(token), userId: u.id, expiresAt: new Date(Date.now() + TTL_MS) });
  const link = `${baseUrl.replace(/\/$/, "")}/dat-lai-mat-khau?token=${token}`;
  await send({
    to: [u.email],
    subject: "Đặt lại mật khẩu Sổ HKD",
    text: `Chào ${u.name},\n\nCó yêu cầu đặt lại mật khẩu cho tài khoản ${u.email}. Mở liên kết sau trong vòng 1 giờ để đặt mật khẩu mới:\n\n${link}\n\nNếu bạn không yêu cầu, hãy bỏ qua email này.`,
  });
}

export async function resetPasswordWithToken(token: string, password: string): Promise<void> {
  if (password.length < 8) throw new Error("Mật khẩu tối thiểu 8 ký tự.");
  const db = await getDb();
  const [r] = await db.select().from(s.passwordResets).where(and(
    eq(s.passwordResets.tokenHash, sha(token)), isNull(s.passwordResets.usedAt), gt(s.passwordResets.expiresAt, new Date()),
  ));
  if (!r) throw new Error("Liên kết không hợp lệ hoặc đã hết hạn.");
  await db.update(s.passwordResets).set({ usedAt: new Date() }).where(eq(s.passwordResets.tokenHash, r.tokenHash));
  await db.update(s.users).set({ passwordHash: hashPassword(password) }).where(eq(s.users.id, r.userId));
  await db.delete(s.sessions).where(eq(s.sessions.userId, r.userId));
}
