process.env.PGLITE_DIR = "memory://";
import { getDb, schema } from "@/db";
import { seedDatabase } from "@/db/seed";
import { eq } from "drizzle-orm";

export async function seededDb() {
  const db = await getDb();
  await seedDatabase(db);
  return db;
}

export async function customerId(code: string) {
  const db = await getDb();
  const [c] = await db.select().from(schema.customers).where(eq(schema.customers.code, code));
  return c.id;
}
