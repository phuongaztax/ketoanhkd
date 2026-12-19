import ExcelJS from "exceljs";
import { readSheetRows, type Cell } from "./sheet";
import { normalizeText, parseVnNumber, parseVnDate } from "./vn";
import { emptyInvoice, validateInvoice, type ParsedInvoice } from "./types";

export const TEMPLATE_HEADERS = [
  "Loại (BR/MV/CTK)", "Ký hiệu mẫu", "Ký hiệu HĐ", "Số HĐ", "Ngày (dd/mm/yyyy)", "Tên đối tác", "MST đối tác", "Diễn giải",
  "Nhóm ngành (DT)", "Khoản mục CP (a-f)", "Tiền hàng", "Thuế GTGT", "Tổng thanh toán", "Thanh toán qua (TM/mã TK/Không)",
];

const FIELDS: Record<string, string[]> = {
  kind: ["loai"],
  templateCode: ["ky hieu mau"],
  series: ["ky hieu hd", "ky hieu hoa don"],
  number: ["so hd", "so hoa don"],
  date: ["ngay lap", "ngay hd", "ngay hoa don", "ngay"],
  partnerName: ["ten doi tac"],
  partnerTaxCode: ["mst doi tac"],
  sellerTaxCode: ["mst nguoi ban"],
  sellerName: ["ten nguoi ban"],
  sellerAddress: ["dia chi nguoi ban"],
  buyerTaxCode: ["mst nguoi mua"],
  buyerName: ["ten nguoi mua"],
  description: ["dien giai", "noi dung"],
  group: ["nhom nganh"],
  cost: ["khoan muc"],
  subtotal: ["tien hang", "tong tien chua thue"],
  vat: ["thue gtgt", "tong tien thue"],
  total: ["tong thanh toan", "tong tien thanh toan"],
  payment: ["thanh toan qua"],
  status: ["trang thai"],
};

function mapHeader(row: Cell[]): Record<string, number> | null {
  const heads = row.map(normalizeText);
  const map: Record<string, number> = {};
  for (const [field, syns] of Object.entries(FIELDS)) {
    const idx = heads.findIndex((h, i) => syns.some((s) => h.startsWith(s)) && !Object.values(map).includes(i));
    if (idx >= 0) map[field] = idx;
  }
  return map.number !== undefined && map.date !== undefined ? map : null;
}

/** Đọc Excel hóa đơn: file mẫu của app hoặc bảng kê tải từ cổng hóa đơn điện tử. */
export async function parseInvoiceExcel(buf: Buffer, fileName = ""): Promise<ParsedInvoice[]> {
  const rows = await readSheetRows(buf, fileName, "HoaDon");
  let headerIdx = -1, map: Record<string, number> | null = null;
  for (let i = 0; i < Math.min(rows.length, 30); i++) {
    map = mapHeader(rows[i]);
    if (map) { headerIdx = i; break; }
  }
  if (!map) throw new Error("Không tìm thấy dòng tiêu đề (cần có cột 'Số hóa đơn' và 'Ngày').");
  const get = (r: Cell[], f: string) => (map![f] === undefined ? null : r[map![f]]);
  const s = (r: Cell[], f: string) => String(get(r, f) ?? "").trim();
  const out: ParsedInvoice[] = [];
  for (const r of rows.slice(headerIdx + 1)) {
    if (!r || r.every((c) => c == null || String(c).trim() === "")) continue;
    const kindRaw = normalizeText(s(r, "kind"));
    const kindHint = kindRaw.startsWith("br") || kindRaw.includes("ban ra") ? "sale" : kindRaw.startsWith("mv") || kindRaw.includes("mua vao") ? "purchase" : kindRaw.startsWith("ctk") || kindRaw.includes("khac") ? "other" : null;
    const number = s(r, "number");
    if (!number && kindHint !== "other") continue; // dòng tổng/ghi chú
    if (/huy|thay the/.test(normalizeText(s(r, "status"))) && !/moi/.test(normalizeText(s(r, "status")))) continue;
    const inv = emptyInvoice();
    inv.kindHint = kindHint;
    inv.templateCode = s(r, "templateCode"); inv.series = s(r, "series"); inv.number = number;
    inv.date = parseVnDate(get(r, "date"));
    const partnerName = s(r, "partnerName"), partnerTax = s(r, "partnerTaxCode");
    inv.sellerName = s(r, "sellerName"); inv.sellerTaxCode = s(r, "sellerTaxCode"); inv.sellerAddress = s(r, "sellerAddress");
    inv.buyerName = s(r, "buyerName"); inv.buyerTaxCode = s(r, "buyerTaxCode");
    if (partnerName || partnerTax) {
      if (kindHint === "sale") { inv.buyerName ||= partnerName; inv.buyerTaxCode ||= partnerTax; }
      else { inv.sellerName ||= partnerName; inv.sellerTaxCode ||= partnerTax; }
    }
    inv.description = s(r, "description");
    inv.industryGroup = s(r, "group").toUpperCase() || null;
    inv.costCategory = s(r, "cost").toLowerCase() || null;
    inv.payment = s(r, "payment") || null;
    inv.subtotal = Math.round(parseVnNumber(get(r, "subtotal")) ?? 0);
    inv.vat = Math.round(parseVnNumber(get(r, "vat")) ?? 0);
    inv.total = Math.round(parseVnNumber(get(r, "total")) ?? inv.subtotal + inv.vat);
    if (!inv.subtotal && inv.total) inv.subtotal = inv.total - inv.vat;
    inv.errors = validateInvoice(inv);
    out.push(inv);
  }
  return out;
}

/** File Excel mẫu để nhân viên điền chứng từ. */
export function invoiceTemplateWorkbook(): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("HoaDon");
  ws.addRow(TEMPLATE_HEADERS);
  ws.getRow(1).font = { bold: true };
  ws.columns.forEach((c, i) => { c.width = [8, 10, 12, 10, 14, 30, 14, 36, 10, 10, 15, 13, 15, 14][i]; });
  const hd = wb.addWorksheet("HuongDan");
  [
    ["Cột", "Ý nghĩa"],
    ["Loại", "BR = hóa đơn bán ra; MV = hóa đơn mua vào; CTK = chứng từ khác (bảng lương, bảng tổng hợp doanh thu không có hóa đơn...)"],
    ["Số HĐ", "Bắt buộc với BR, MV. Dòng không có số HĐ (trừ CTK) bị bỏ qua — ví dụ dòng tổng cộng."],
    ["Ngày", "dd/mm/yyyy"],
    ["Đối tác", "BR: người mua; MV/CTK: người bán / người nhận tiền"],
    ["Nhóm ngành (DT)", "Cho khoản doanh thu: N1..N6 (xem Tham số thuế). Để trống = nhóm mặc định của khách"],
    ["Khoản mục CP", "Cho khoản chi: a) NVL, hàng hóa; b) lương; c) khấu hao; d) dịch vụ mua ngoài; e) lãi vay; f) khác"],
    ["Số tiền", "Ghi số, có thể dùng dấu chấm phân cách nghìn: 1.250.000"],
    ["Thanh toán qua", "TM = tiền mặt; mã tài khoản ngân hàng của khách (VD: VCB); Không = không chi tiền (khấu hao...)"],
    [],
    ["Ví dụ dòng (KHÔNG nhập ở sheet này):"],
    ["BR", "2", "C26ABC", "125", "15/10/2026", "Khách lẻ", "", "Bán hàng tháng 10", "N1", "", "12.500.000", "0", "12.500.000", "TM"],
  ].forEach((r) => hd.addRow(r));
  hd.getColumn(1).width = 18; hd.getColumn(2).width = 100;
  return wb;
}
