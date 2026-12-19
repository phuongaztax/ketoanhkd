export type IndustryGroup = {
  code: string; // N1..N6
  name: string;
  vatRate: number; // 0.01 = 1%
  pitRate: number; // tỷ lệ TNCN theo PP tỷ lệ
  vatReducible: boolean; // được giảm GTGT theo NĐ 174/2025
};

export type TaxParams = {
  threshold: number; // ngưỡng doanh thu năm không chịu thuế
  groups: IndustryGroup[];
  incomeBands: { from: number; rate: number; label: string }[]; // PP thu nhập, xếp tăng dần theo from
  vatReduction: { rate: number; until: string } | null; // giảm 20% mức tỷ lệ GTGT đến ngày until (yyyy-mm-dd)
  costCategories: { code: string; name: string }[];
};
