import type { Sample } from "@/lib/sample/load-sample";
import type { EngineInput, EngineDoc } from "@/lib/tax/engine";
import { periodRange } from "@/lib/tax/periods";

/** Chuyển dữ liệu file Excel mẫu thành EngineInput cho một khách, kỳ Q4/2026. */
export function sampleInput(s: Sample, code: string): EngineInput {
  const c = s.customers.find((x) => x.code === code)!;
  const isKH03 = code === "KH03";
  const docs: EngineDoc[] = s.docs.filter((d) => d.customerCode === code).map((d, i) => {
    const revenue = d.type === "BR" || (d.type === "CTK" && !!d.industryGroup && !d.costCategory);
    return {
      id: i + 1,
      kind: d.type === "BR" ? "sale" : d.type === "MV" ? "purchase" : "other",
      direction: revenue ? "revenue" : "expense",
      date: d.date, series: d.series, number: d.number, description: d.description,
      industryGroup: d.industryGroup, costCategory: d.costCategory,
      subtotal: d.subtotal, total: d.subtotal + d.vat,
      paymentMethod: d.payment === "TM" ? "cash" : d.payment === "VCB" ? "bank:1" : "none",
      lines: d.inventoryQty ? [{ inventoryItemId: 1, qty: d.inventoryQty, amount: d.subtotal }] : [],
    };
  });
  const openingRevenueByGroup =
    code === "KH02" ? s.kh02PriorByGroup : c.priorRevenue ? { [c.group]: c.priorRevenue } : {};
  return {
    customer: {
      taxMethod: c.method, industryGroups: code === "KH02" ? ["N4", "N1"] : [c.group],
      expectedAnnualRevenue: c.expectedAnnual, openingDate: "2026-09-30",
      openingCash: isKH03 ? s.kh03Opening.cash : 0, openingRevenueByGroup,
    },
    banks: [{ id: 1, code: "VCB", bankName: "Vietcombank", openingBalance: isKH03 ? s.kh03Opening.vcb : 0 }],
    inventory: isKH03 ? [{ id: 1, name: "Xi măng PCB40", unit: "bao", openingQty: s.kh03Opening.xmQty, openingUnitPrice: s.kh03Opening.xmPrice }] : [],
    period: periodRange("Q", 2026, 4),
    docs,
    txns: [],
  };
}
