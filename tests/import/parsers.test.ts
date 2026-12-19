import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import ExcelJS from "exceljs";
import { parseVnNumber, parseVnDate, normalizeText } from "@/lib/import/vn";
import { parseInvoiceXml } from "@/lib/import/invoice-xml";
import { parseInvoiceExcel, invoiceTemplateWorkbook } from "@/lib/import/invoice-excel";

const fx = (f: string) => path.join(__dirname, "..", "fixtures", "files", f);

describe("parseVnNumber", () => {
  it("đọc số kiểu Việt Nam và kiểu quốc tế", () => {
    expect(parseVnNumber("1.234.567")).toBe(1234567);
    expect(parseVnNumber("1,234,567")).toBe(1234567);
    expect(parseVnNumber("1.234.567,5")).toBe(1234567.5);
    expect(parseVnNumber("50,5")).toBe(50.5);
    expect(parseVnNumber(" -2.000 ")).toBe(-2000);
    expect(parseVnNumber(1500)).toBe(1500);
    expect(parseVnNumber("")).toBeNull();
    expect(parseVnNumber("abc")).toBeNull();
  });
});

describe("parseVnDate", () => {
  it("dd/mm/yyyy, yyyy-mm-dd, Date, số serial Excel", () => {
    expect(parseVnDate("05/11/2026")).toBe("2026-11-05");
    expect(parseVnDate("5/1/2026")).toBe("2026-01-05");
    expect(parseVnDate("2026-11-05")).toBe("2026-11-05");
    expect(parseVnDate(new Date(Date.UTC(2026, 10, 5)))).toBe("2026-11-05");
    expect(parseVnDate(46331)).toBe("2026-11-05");
    expect(parseVnDate("31/02/2026")).toBeNull();
  });
});

it("normalizeText bỏ dấu, chữ thường", () => {
  expect(normalizeText("  Số Hóa Đơn ")).toBe("so hoa don");
});

describe("parseInvoiceXml", () => {
  it("hóa đơn bán ra có dòng hàng", () => {
    const inv = parseInvoiceXml(fs.readFileSync(fx("hd-ban-ra.xml"), "utf8"));
    expect(inv).toMatchObject({ templateCode: "2", series: "C26HPC", number: "110", date: "2026-12-28", sellerTaxCode: "8000000022", buyerTaxCode: "0101234567", subtotal: 11_400_000, vat: 0, total: 11_400_000 });
    expect(inv.lines).toHaveLength(2);
    expect(inv.lines[0]).toMatchObject({ itemName: "Suất ăn trưa", unit: "Suất", qty: 120, unitPrice: 85000, amount: 10_200_000 });
    expect(inv.errors).toEqual([]);
  });
  it("hóa đơn mua vào: số lượng thập phân, thuế suất", () => {
    const inv = parseInvoiceXml(fs.readFileSync(fx("hd-mua-vao.xml"), "utf8"));
    expect(inv.lines[0]).toMatchObject({ qty: 50.5, vatRate: "8%", vatAmount: 484_800 });
    expect(inv.total).toBe(6_544_800);
  });
  it("XML không phải hóa đơn → lỗi rõ ràng", () => {
    expect(() => parseInvoiceXml("<abc/>")).toThrow(/không phải hóa đơn/i);
  });
});

describe("parseInvoiceExcel", () => {
  it("đọc file mẫu của app, bỏ dòng thiếu số hóa đơn, đánh dấu lỗi", async () => {
    const wb = invoiceTemplateWorkbook();
    const ws = wb.getWorksheet("HoaDon")!;
    ws.addRow(["BR", "2", "C26HPC", "111", "29/12/2026", "Khách lẻ", "", "Bán hàng", "N4", "", "5.000.000", "0", "5.000.000", "TM"]);
    ws.addRow(["MV", "1", "C26ABC", "77", "30/12/2026", "Nhà cung cấp A", "0301234567", "Mua hàng", "", "a", 1000000, 80000, 1080000, "VCB"]);
    ws.addRow(["BR", "2", "C26HPC", "", "29/12/2026", "", "", "dòng thiếu số", "", "", 1, 0, 1, ""]);
    ws.addRow(["BR", "2", "C26HPC", "112", "99/99/2026", "Khách", "", "Ngày sai", "N4", "", 100, 0, 100, "TM"]);
    ws.addRow(["", "", "", "", "", "", "", "Tổng cộng", "", "", 6000100, 80000, 6080100, ""]);
    const buf = Buffer.from(await wb.xlsx.writeBuffer());
    const rows = await parseInvoiceExcel(buf);
    expect(rows.map((r) => r.number)).toEqual(["111", "77", "112"]);
    expect(rows[0]).toMatchObject({ kindHint: "sale", date: "2026-12-29", subtotal: 5_000_000, total: 5_000_000, industryGroup: "N4", payment: "TM", errors: [] });
    expect(rows[1]).toMatchObject({ kindHint: "purchase", sellerTaxCode: "0301234567", costCategory: "a", vat: 80000 });
    expect(rows[2].errors.join()).toMatch(/ngày/i);
  });
  it("đọc bảng kê tải từ cổng hóa đơn điện tử (tiêu đề ở dòng giữa file)", async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Sheet1");
    ws.addRow(["DANH SÁCH HÓA ĐƠN"]);
    ws.addRow(["Từ ngày 01/10/2026 đến ngày 31/12/2026"]);
    ws.addRow([]);
    ws.addRow(["STT", "Ký hiệu mẫu số", "Ký hiệu hóa đơn", "Số hóa đơn", "Ngày lập", "MST người bán/MST người xuất hàng", "Tên người bán/Tên người xuất hàng", "Địa chỉ người bán", "Tổng tiền chưa thuế", "Tổng tiền thuế", "Tổng tiền chiết khấu thương mại", "Tổng tiền phí", "Tổng tiền thanh toán", "Đơn vị tiền tệ", "Trạng thái hóa đơn"]);
    ws.addRow([1, "1", "C26TPS", "2231", "05/10/2026", "0309876543", "Công ty CP Thực phẩm Sạch", "HCM", "85.000.000", "6.800.000", "0", "0", "91.800.000", "VND", "Hóa đơn mới"]);
    const rows = await parseInvoiceExcel(Buffer.from(await wb.xlsx.writeBuffer()));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ kindHint: null, series: "C26TPS", number: "2231", sellerTaxCode: "0309876543", sellerName: "Công ty CP Thực phẩm Sạch", subtotal: 85_000_000, vat: 6_800_000, total: 91_800_000 });
  });
});
