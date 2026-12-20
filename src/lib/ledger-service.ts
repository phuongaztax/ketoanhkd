import { and, eq, gt, gte, lte, desc, inArray } from "drizzle-orm";
import type { OtherTaxEntry } from "@/lib/tax/s3a";
import { getDb, schema as s } from "@/db";
import { computeLedgers, type EngineDoc, type LedgerResult } from "@/lib/tax/engine";
import { parseKey, type PeriodRange } from "@/lib/tax/periods";
import { defaultTaxParams } from "@/lib/tax/default-params";
import type { TaxParams } from "@/lib/tax/types";

/** Bộ tham số thuế có hiệu lực tại ngày `date` (mới nhất có effectiveFrom ≤ date). */
export async function getTaxParams(date: string): Promise<TaxParams> {
  const db = await getDb();
  const [row] = await db.select().from(s.taxParams).where(lte(s.taxParams.effectiveFrom, date)).orderBy(desc(s.taxParams.effectiveFrom)).limit(1);
  return row?.data ?? defaultTaxParams;
}

export type LedgerBundle = {
  customer: typeof s.customers.$inferSelect;
  banks: (typeof s.bankAccounts.$inferSelect)[];
  period: PeriodRange;
  params: TaxParams;
  result: LedgerResult;
  otherTaxes: OtherTaxEntry[];
};

/** Đọc dữ liệu một khách từ DB và tính sổ/thuế cho kỳ `periodKey` (2026-Q4, 2026-M01, 2026). */
export async function getLedgers(customerId: number, periodKey: string): Promise<LedgerBundle> {
  const db = await getDb();
  const period = parseKey(periodKey);
  const [customer] = await db.select().from(s.customers).where(eq(s.customers.id, customerId));
  if (!customer) throw new Error("Không tìm thấy khách hàng");
  const banks = await db.select().from(s.bankAccounts).where(eq(s.bankAccounts.customerId, customerId));
  const inventory = await db.select().from(s.inventoryItems).where(eq(s.inventoryItems.customerId, customerId));
  const docRows = await db.select().from(s.documents).where(and(
    eq(s.documents.customerId, customerId), gt(s.documents.date, customer.openingDate), lte(s.documents.date, period.end),
  ));
  const lines = docRows.length
    ? await db.select().from(s.documentLines).where(inArray(s.documentLines.documentId, docRows.map((d) => d.id)))
    : [];
  const docs: EngineDoc[] = docRows.map((d) => ({
    id: d.id, kind: d.kind, direction: d.direction, date: d.date, series: d.series, number: d.number,
    description: d.description, industryGroup: d.industryGroup, costCategory: d.costCategory,
    subtotal: d.subtotal, total: d.total, paymentMethod: d.paymentMethod,
    lines: lines.filter((l) => l.documentId === d.id).map((l) => ({ inventoryItemId: l.inventoryItemId, qty: l.qty, amount: l.amount })),
  }));
  const txns = await db.select().from(s.bankTransactions).where(and(
    eq(s.bankTransactions.customerId, customerId), eq(s.bankTransactions.approved, true),
    gt(s.bankTransactions.date, customer.openingDate), lte(s.bankTransactions.date, period.end),
  ));
  const params = await getTaxParams(period.end);
  const result = computeLedgers({
    customer: {
      taxMethod: customer.taxMethod, industryGroups: customer.industryGroups,
      expectedAnnualRevenue: customer.expectedAnnualRevenue, revenueGroup: customer.revenueGroup, openingDate: customer.openingDate,
      openingCash: customer.openingCash, openingRevenueByGroup: customer.openingRevenueByGroup,
    },
    banks: banks.map((b) => ({ id: b.id, code: b.code, bankName: b.bankName, openingBalance: b.openingBalance })),
    inventory: inventory.map((i) => ({ id: i.id, name: i.name, unit: i.unit, openingQty: Number(i.openingQty), openingUnitPrice: i.openingUnitPrice })),
    period,
    docs,
    txns: txns.map((t) => ({ date: t.date, description: t.description, amountIn: t.amountIn, amountOut: t.amountOut, bankAccountId: t.bankAccountId, includeInRevenue: t.includeInRevenue, industryGroup: t.industryGroup })),
  }, params);
  const others = await db.select().from(s.otherTaxEntries).where(and(
    eq(s.otherTaxEntries.customerId, customerId), gte(s.otherTaxEntries.date, period.start), lte(s.otherTaxEntries.date, period.end),
  ));
  const otherTaxes: OtherTaxEntry[] = others.map((o) => ({ date: o.date, description: o.description, kind: o.kind, qty: Number(o.qty), absoluteRate: o.absoluteRate, unitPrice: o.unitPrice, taxRate: Number(o.taxRate) }));
  return { customer, banks, period, params, result, otherTaxes };
}
