import type { TaxParams } from "./types";

/** Giá trị khởi tạo = sheet ThamSo của docs/specs/mau-test-so-to-khai-HKD-Q4-2026.xlsx */
export const defaultTaxParams: TaxParams = {
  threshold: 1_000_000_000,
  groups: [
    { code: "N1", name: "Phân phối, cung cấp hàng hóa", vatRate: 0.01, pitRate: 0.005, vatReducible: true },
    { code: "N2", name: "Dịch vụ, xây dựng không bao thầu nguyên vật liệu", vatRate: 0.05, pitRate: 0.02, vatReducible: true },
    { code: "N3", name: "Cho thuê tài sản, đại lý bảo hiểm, xổ số, bán hàng đa cấp", vatRate: 0.05, pitRate: 0.05, vatReducible: false },
    { code: "N4", name: "Sản xuất, vận tải, dịch vụ có gắn với hàng hóa, xây dựng có bao thầu nguyên vật liệu", vatRate: 0.03, pitRate: 0.015, vatReducible: true },
    { code: "N5", name: "Cung cấp sản phẩm, dịch vụ nội dung thông tin số", vatRate: 0.05, pitRate: 0.05, vatReducible: false },
    { code: "N6", name: "Hoạt động kinh doanh khác", vatRate: 0.02, pitRate: 0.01, vatReducible: true },
  ],
  incomeBands: [
    { from: 0, rate: 0.15, label: "Trên 1 tỷ đến 3 tỷ" },
    { from: 3_000_000_001, rate: 0.17, label: "Trên 3 tỷ đến 50 tỷ" },
    { from: 50_000_000_001, rate: 0.2, label: "Trên 50 tỷ" },
  ],
  vatReduction: { rate: 0.2, until: "2026-12-31" },
  costCategories: [
    { code: "a", name: "Chi phí nguyên vật liệu, hàng hóa" },
    { code: "b", name: "Chi phí tiền lương, tiền công, bảo hiểm và các khoản trả cho người lao động" },
    { code: "c", name: "Chi phí khấu hao tài sản cố định" },
    { code: "d", name: "Chi phí dịch vụ mua ngoài (điện, nước, vận chuyển, thuê nhà, sửa chữa...)" },
    { code: "e", name: "Chi phí lãi vay" },
    { code: "f", name: "Chi phí khác trực tiếp phục vụ hoạt động kinh doanh" },
  ],
};
