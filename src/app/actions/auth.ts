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
