import "server-only";
import { cookies } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { SESSION_COOKIE, userFromToken, type User } from "./auth-core";
import { canAccessCustomer } from "./access";

export async function getSessionUser(): Promise<User | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return userFromToken(token);
}

export async function requireUser(): Promise<User> {
  const u = await getSessionUser();
  if (!u) redirect("/login");
  return u;
}

export async function requireAdmin(): Promise<User> {
  const u = await requireUser();
  if (u.role !== "admin") notFound();
  return u;
}

/** Dùng trong trang và server action: nhân viên không được giao → 404. */
export async function requireCustomer(customerId: number): Promise<User> {
  const u = await requireUser();
  if (!Number.isInteger(customerId) || !(await canAccessCustomer(u, customerId))) notFound();
  return u;
}
