import type { TaxParams } from "./types";
import type { TaxMethod } from "./engine";

/**
 * Nhóm hộ theo doanh thu năm (NQ 198/2025, Luật TNCN 109/2025, TT 152/2025):
 * 1: ≤ ngưỡng → không nộp thuế, sổ S1a
 * 2: trên ngưỡng – 3 tỷ → chọn PP tỷ lệ % (S2a) hoặc PP thu nhập (S2b–S2e)
 * 3: trên 3 tỷ – 50 tỷ → bắt buộc PP thu nhập
 * 4: trên 50 tỷ → bắt buộc PP thu nhập
 */
export type HouseholdGroup = 1 | 2 | 3 | 4;

export const METHOD_SHORT: Record<TaxMethod, string> = {
  exempt: "Không nộp thuế (dưới ngưỡng)",
  ratio: "Tỷ lệ % trên doanh thu",
  income: "Thu nhập (doanh thu − chi phí)",
};

export function allowedMethods(group: number): TaxMethod[] {
  if (group === 1) return ["exempt"];
  if (group === 2) return ["ratio", "income"];
  if (group === 3 || group === 4) return ["income"];
  return [];
}

export type LedgerInfo = { code: string; name: string };

export function ledgersFor(method: TaxMethod): LedgerInfo[] {
  if (method === "exempt") return [{ code: "S1a-HKD", name: "Sổ chi tiết doanh thu bán hàng hóa, dịch vụ" }];
  if (method === "ratio") return [{ code: "S2a-HKD", name: "Sổ doanh thu bán hàng hóa, dịch vụ (theo nhóm ngành)" }];
  return [
    { code: "S2b-HKD", name: "Sổ doanh thu bán hàng hóa, dịch vụ" },
    { code: "S2c-HKD", name: "Sổ chi tiết doanh thu, chi phí" },
    { code: "S2d-HKD", name: "Sổ chi tiết vật liệu, dụng cụ, sản phẩm, hàng hóa" },
    { code: "S2e-HKD", name: "Sổ chi tiết tiền (tiền mặt, tiền gửi)" },
  ];
}

export const FORM_FOR: Record<TaxMethod, string> = { exempt: "01/TKN-CNKD (năm)", ratio: "01/CNKD", income: "01/CNKD" };

export function validateTaxChoice(group: number, method: TaxMethod): void {
  const allowed = allowedMethods(group);
  if (!allowed.length) throw new Error("Nhóm hộ không hợp lệ (chọn 1–4).");
  if (!allowed.includes(method)) {
    throw new Error(`Nhóm ${group} chỉ được dùng: ${allowed.map((m) => METHOD_SHORT[m]).join(" hoặc ")}.`);
  }
}

const ty = (v: number) => `${(v / 1_000_000_000).toLocaleString("vi-VN")} tỷ`;

/** Mô tả 4 nhóm theo tham số thuế hiện hành (ngưỡng, bậc thuế suất PP thu nhập). */
export function householdGroups(params: TaxParams) {
  const b = params.incomeBands;
  const lower = (i: number) => (b[i] ? b[i].from - 1 : 0);
  return [
    { group: 1 as const, label: `Doanh thu năm đến ${ty(params.threshold)}`, note: "Không nộp GTGT, TNCN" },
    { group: 2 as const, label: `Trên ${ty(params.threshold)} đến ${ty(lower(1))}`, note: `Chọn PP tỷ lệ % hoặc PP thu nhập (${pct(b[0]?.rate)})` },
    { group: 3 as const, label: `Trên ${ty(lower(1))} đến ${ty(lower(2))}`, note: `Bắt buộc PP thu nhập (${pct(b[1]?.rate)})` },
    { group: 4 as const, label: `Trên ${ty(lower(2))}`, note: `Bắt buộc PP thu nhập (${pct(b[2]?.rate)})` },
  ];
}
const pct = (r?: number) => (r == null ? "" : `${Math.round(r * 100)}%`);

export function groupFromRevenue(params: TaxParams, revenue: number): HouseholdGroup {
  if (revenue <= params.threshold) return 1;
  const b = params.incomeBands;
  if (b[2] && revenue >= b[2].from) return 4;
  if (b[1] && revenue >= b[1].from) return 3;
  return 2;
}

/** Bậc thuế suất PP thu nhập theo nhóm hộ (nhóm 2 → bậc đầu). */
export function incomeBandForGroup(params: TaxParams, group: number) {
  const i = Math.min(Math.max(group - 2, 0), params.incomeBands.length - 1);
  return params.incomeBands[i];
}
