export const fmtMoney = (n: number | null | undefined) =>
  n == null ? "" : n === 0 ? "-" : (n < 0 ? "(" : "") + Math.abs(Math.round(n)).toLocaleString("vi-VN") + (n < 0 ? ")" : "");
export const fmtPct = (r: number) => `${(r * 100).toLocaleString("vi-VN", { maximumFractionDigits: 2 })}%`;
export const fmtQty = (n: number) => n.toLocaleString("vi-VN", { maximumFractionDigits: 3 });

export const STATUS_LABEL: Record<string, string> = {
  chua_nhan: "Chưa nhận chứng từ",
  da_nhan: "Đã nhận chứng từ",
  dang_lam: "Đang làm",
  da_xong: "Đã xong",
};
export const STATUS_CLASS: Record<string, string> = {
  chua_nhan: "bg-danger-soft text-danger",
  da_nhan: "bg-warn-soft text-warn",
  dang_lam: "bg-blue-50 text-blue-700",
  da_xong: "bg-brand-soft text-brand",
};
export const METHOD_LABEL: Record<string, string> = {
  exempt: "Dưới ngưỡng (không nộp)",
  ratio: "Tỷ lệ % trên doanh thu",
  income: "Thu nhập (DT − chi phí)",
};
export const FREQ_LABEL: Record<string, string> = { month: "Tháng", quarter: "Quý", year: "Năm" };
