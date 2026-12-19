import { eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { getTaxParams } from "@/lib/ledger-service";
import { todayVN } from "@/lib/tax/periods";
import type { DocOptions } from "@/components/documents/invoice-editor";

export async function docOptions(customerId: number): Promise<DocOptions> {
  const db = await getDb();
  const [c] = await db.select().from(s.customers).where(eq(s.customers.id, customerId));
  const params = await getTaxParams(todayVN());
  const banks = await db.select().from(s.bankAccounts).where(eq(s.bankAccounts.customerId, customerId));
  const items = await db.select().from(s.inventoryItems).where(eq(s.inventoryItems.customerId, customerId));
  const groups = [...c.industryGroups.map((g) => params.groups.find((x) => x.code === g)!).filter(Boolean), ...params.groups.filter((g) => !c.industryGroups.includes(g.code))];
  return {
    groups: groups.map((g) => ({ code: g.code, name: g.name })),
    costs: params.costCategories,
    banks: banks.map((b) => ({ id: b.id, code: b.code, bankName: b.bankName })),
    items: items.map((i) => ({ id: i.id, name: i.name, unit: i.unit })),
    customerTaxCode: c.taxCode, customerName: c.name,
  };
}
