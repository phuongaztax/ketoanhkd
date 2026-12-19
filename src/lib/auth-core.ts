import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { and, eq, gt, sql } from "drizzle-orm";
import { getDb, schema as s } from "@/db";

export type User = typeof s.users.$inferSelect;
export const SESSION_COOKIE = "khkd_session";
export const SESSION_DAYS = 7;

export async function verifyLogin(email: string, password: string): Promise<User | null> {
  const db = await getDb();
  const [u] = await db.select().from(s.users).where(sql`lower(${s.users.email}) = ${email.trim().toLowerCase()}`);
  if (!u || !u.active) return null;
  return bcrypt.compareSync(password, u.passwordHash) ? u : null;
}

export async function createSession(userId: number): Promise<{ token: string; expiresAt: Date }> {
  const db = await getDb();
  const token = crypto.randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db.insert(s.sessions).values({ token, userId, expiresAt });
  return { token, expiresAt };
}

export async function userFromToken(token: string | undefined): Promise<User | null> {
  if (!token) return null;
  const db = await getDb();
  const [row] = await db.select({ u: s.users }).from(s.sessions).innerJoin(s.users, eq(s.users.id, s.sessions.userId))
    .where(and(eq(s.sessions.token, token), gt(s.sessions.expiresAt, new Date())));
  return row && row.u.active ? row.u : null;
}

export async function deleteSession(token: string) {
  const db = await getDb();
  await db.delete(s.sessions).where(eq(s.sessions.token, token));
}

export const hashPassword = (p: string) => bcrypt.hashSync(p, 10);
