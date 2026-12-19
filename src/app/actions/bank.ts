"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireCustomer } from "@/lib/auth";
import { getDb, schema as s } from "@/db";
import type { ColumnMapping } from "@/db/schema";
import { readSheetRows, type Cell } from "@/lib/import/sheet";
import { guessMapping, type ParsedTxn } from "@/lib/import/bank-statement";
import { importStatement, approveTransactions, setRevenueFlag, setCategory, deleteStatement } from "@/lib/bank/service";

const err = (e: unknown) => ({ error: e instanceof Error ? e.message : String(e) });

export async function readStatementFile(customerId: number, f: FormData): Promise<{ rows?: string[][]; mapping?: ColumnMapping | null; error?: string }> {
  await requireCustomer(customerId);
  try {
    const file = f.get("file");
    if (!(file instanceof File) || !file.size) return { error: "Chưa chọn file." };
    if (file.size > 10 * 1024 * 1024) return { error: "File quá lớn (tối đa 10 MB)." };
    const raw = await readSheetRows(Buffer.from(await file.arrayBuffer()), file.name);
    const rows = raw.map((r) => r.map((c: Cell) => (c instanceof Date ? `${String(c.getUTCDate()).padStart(2, "0")}/${String(c.getUTCMonth() + 1).padStart(2, "0")}/${c.getUTCFullYear()}` : c == null ? "" : String(c))));
    const db = await getDb();
    const accId = Number(f.get("bankAccountId"));
    const [acc] = await db.select().from(s.bankAccounts).where(and(eq(s.bankAccounts.id, accId), eq(s.bankAccounts.customerId, customerId)));
    let mapping: ColumnMapping | null = null;
    if (acc) {
      const [saved] = await db.select().from(s.bankMappings).where(and(eq(s.bankMappings.customerId, customerId), eq(s.bankMappings.bankName, acc.bankName)));
      mapping = saved?.mapping ?? null;
    }
    const guessed = guessMapping(rows);
    if (!mapping || (guessed && guessed.headerRow !== mapping.headerRow)) mapping = guessed ?? mapping;
    return { rows, mapping };
  } catch (e) { return err(e); }
}

export async function saveStatement(customerId: number, bankAccountId: number, fileName: string, txns: ParsedTxn[], mapping: ColumnMapping) {
  const user = await requireCustomer(customerId);
  try {
    const r = await importStatement(user, customerId, bankAccountId, fileName, txns, mapping);
    revalidatePath(`/khach-hang/${customerId}`, "layout");
    return { inserted: r.inserted, skippedLocked: r.skippedLocked, skippedDuplicate: r.skippedDuplicate };
  } catch (e) { return err(e); }
}

export async function txnAction(customerId: number, op: "approve" | "unapprove" | "include" | "exclude" | "category", ids: number[], opts: { group?: string | null; confirmed?: boolean; category?: string | null } = {}) {
  const user = await requireCustomer(customerId);
  try {
    let res: { needsConfirm?: boolean; matches?: string[] } = {};
    if (op === "approve" || op === "unapprove") await approveTransactions(user, customerId, ids, op === "approve");
    else if (op === "include" || op === "exclude") res = await setRevenueFlag(user, customerId, ids, op === "include", opts.group ?? null, !!opts.confirmed);
    else await setCategory(user, customerId, ids, opts.category ?? null);
    revalidatePath(`/khach-hang/${customerId}`, "layout");
    return res;
  } catch (e) { return err(e); }
}

export async function removeStatement(customerId: number, statementId: number) {
  const user = await requireCustomer(customerId);
  try { await deleteStatement(user, customerId, statementId); revalidatePath(`/khach-hang/${customerId}`, "layout"); return {}; }
  catch (e) { return err(e); }
}
