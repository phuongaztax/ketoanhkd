import { describe, it, expect } from "vitest";
import { aiResultToInvoice, pdfAiConfigured } from "@/lib/import/invoice-pdf";

describe("chuyển kết quả AI thành hóa đơn", () => {
  it("chuẩn hóa ngày, số và kiểm tra tổng", () => {
    const inv = aiResultToInvoice({
      templateCode: "1", series: "C26TPS", number: "0002231", date: "05/10/2026",
      sellerName: "Công ty CP Thực phẩm Sạch", sellerTaxCode: "0309876543", sellerAddress: "HCM",
      buyerName: "Quán ăn Phố Cũ", buyerTaxCode: "8000000022",
      lines: [{ itemName: "Thịt heo", unit: "kg", qty: 10, unitPrice: 120000, amount: 1200000, vatRate: "8%", vatAmount: 96000 }],
      subtotal: 1200000, vat: 96000, total: 1296000,
    });
    expect(inv).toMatchObject({ number: "0002231", date: "2026-10-05", total: 1_296_000, errors: [] });
    expect(inv.description).toBe("Thịt heo");
  });
  it("tổng không khớp → báo lỗi để nhân viên kiểm tra", () => {
    const inv = aiResultToInvoice({ series: "A", number: "1", date: "2026-10-05", lines: [], subtotal: 100, vat: 10, total: 999 } as never);
    expect(inv.errors.join()).toMatch(/≠/);
  });
  it("không có khóa AI → báo chưa cấu hình", () => {
    const k = process.env.AI_GATEWAY_API_KEY;
    delete process.env.AI_GATEWAY_API_KEY;
    expect(pdfAiConfigured()).toBe(false);
    if (k) process.env.AI_GATEWAY_API_KEY = k;
  });
});
