"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifyLogin, createSession, deleteSession, SESSION_COOKIE } from "@/lib/auth-core";
import { audit } from "@/lib/access";

export async function login(_prev: { error?: string } | undefined, form: FormData) {
  const email = String(form.get("email") ?? "");
  const password = String(form.get("password") ?? "");
  const user = await verifyLogin(email, password);
  if (!user) return { error: "Email hoặc mật khẩu không đúng, hoặc tài khoản đã bị khóa." };
  const { token, expiresAt } = await createSession(user.id);
  (await cookies()).set(SESSION_COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", expires: expiresAt, path: "/" });
  await audit(user.id, "login", "user", user.id);
  redirect("/");
}

export async function logout() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await deleteSession(token);
  jar.delete(SESSION_COOKIE);
  redirect("/login");
}

export async function forgotPassword(_prev: { error?: string; done?: boolean } | undefined, form: FormData) {
  const { headers } = await import("next/headers");
  const { requestPasswordReset } = await import("@/lib/password-reset");
  const { sendMail, smtpConfigured } = await import("@/lib/mail");
  if (!smtpConfigured()) return { error: "Hệ thống chưa cấu hình gửi email. Vui lòng nhờ quản trị đặt lại mật khẩu." };
  // Liên kết lấy từ APP_URL; chỉ khi chạy dev mới suy ra từ Host (tránh giả mạo Host trong email).
  let base = process.env.APP_URL;
  if (!base && process.env.NODE_ENV !== "production") {
    const h = await headers();
    base = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  }
  if (!base) return { error: "Chưa cấu hình APP_URL. Vui lòng nhờ quản trị đặt lại mật khẩu." };
  try {
    await requestPasswordReset(String(form.get("email") ?? ""), base, sendMail);
  } catch {
    return { error: "Không gửi được email, thử lại sau hoặc nhờ quản trị đặt lại mật khẩu." };
  }
  return { done: true };
}

export async function resetPasswordForm(_prev: { error?: string } | undefined, form: FormData) {
  const { resetPasswordWithToken } = await import("@/lib/password-reset");
  const pw = String(form.get("password") ?? "");
  if (pw !== String(form.get("confirm") ?? "")) return { error: "Hai mật khẩu không khớp." };
  try {
    await resetPasswordWithToken(String(form.get("token") ?? ""), pw);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Lỗi" };
  }
  redirect("/login?reset=1");
}
