import { generateText, Output } from "ai";
import { z } from "zod";
import { parseVnDate, parseVnNumber } from "./vn";
import { emptyInvoice, validateInvoice, type ParsedInvoice } from "./types";

const lineSchema = z.object({
  itemName: z.string().describe("Tên hàng hóa, dịch vụ"),
  unit: z.string().nullable().describe("Đơn vị tính"),
  qty: z.number().nullable(),
  unitPrice: z.number().nullable(),
  amount: z.number().describe("Thành tiền chưa thuế của dòng"),
  vatRate: z.string().nullable().describe("Thuế suất, ví dụ 8%, 10%, KCT"),
  vatAmount: z.number().nullable(),
});

export const pdfInvoiceSchema = z.object({
  templateCode: z.string().nullable().describe("Ký hiệu mẫu số hóa đơn, ví dụ 1 hoặc 2"),
  series: z.string().describe("Ký hiệu hóa đơn, ví dụ C26TAA"),
  number: z.string().describe("Số hóa đơn, giữ nguyên các số 0 ở đầu"),
  date: z.string().describe("Ngày lập hóa đơn, định dạng yyyy-mm-dd"),
  sellerName: z.string().nullable(), sellerTaxCode: z.string().nullable(), sellerAddress: z.string().nullable(),
  buyerName: z.string().nullable(), buyerTaxCode: z.string().nullable(),
  lines: z.array(lineSchema),
  subtotal: z.number().describe("Tổng tiền hàng chưa thuế (VND)"),
  vat: z.number().describe("Tổng tiền thuế GTGT (VND), 0 nếu không có"),
  total: z.number().describe("Tổng tiền thanh toán (VND)"),
});
export type PdfInvoiceAi = z.infer<typeof pdfInvoiceSchema>;

export const pdfAiConfigured = () => !!(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN);

const num = (v: unknown) => (typeof v === "number" ? v : parseVnNumber(v)) ?? 0;

export function aiResultToInvoice(o: Partial<PdfInvoiceAi>): ParsedInvoice {
  const inv = emptyInvoice();
  inv.templateCode = o.templateCode ?? ""; inv.series = o.series ?? ""; inv.number = o.number ?? "";
  inv.date = parseVnDate(o.date ?? "");
  inv.sellerName = o.sellerName ?? ""; inv.sellerTaxCode = (o.sellerTaxCode ?? "").replace(/\s/g, ""); inv.sellerAddress = o.sellerAddress ?? "";
  inv.buyerName = o.buyerName ?? ""; inv.buyerTaxCode = (o.buyerTaxCode ?? "").replace(/\s/g, "");
  inv.lines = (o.lines ?? []).map((l) => ({
    itemName: l.itemName, unit: l.unit ?? null, qty: l.qty ?? null, unitPrice: l.unitPrice ?? null,
    amount: Math.round(num(l.amount)), vatRate: l.vatRate ?? null, vatAmount: Math.round(num(l.vatAmount)),
  }));
  inv.subtotal = Math.round(num(o.subtotal)); inv.vat = Math.round(num(o.vat)); inv.total = Math.round(num(o.total));
  inv.description = inv.lines.map((l) => l.itemName).slice(0, 3).join(", ");
  inv.errors = validateInvoice(inv);
  return inv;
}

/** Đọc hóa đơn PDF (kể cả bản scan) bằng mô hình AI qua Vercel AI Gateway. Kết quả luôn cần nhân viên kiểm tra. */
export async function extractInvoicePdf(pdf: Buffer): Promise<ParsedInvoice> {
  if (!pdfAiConfigured()) throw new Error("Chưa cấu hình AI (AI_GATEWAY_API_KEY) — không đọc tự động được, vui lòng nhập tay.");
  const { output } = await generateText({
    model: process.env.PDF_MODEL || "anthropic/claude-sonnet-5-5",
    output: Output.object({ schema: pdfInvoiceSchema }),
    messages: [{
      role: "user",
      content: [
        { type: "text", text: "Đây là một hóa đơn điện tử Việt Nam. Trích xuất chính xác các trường theo schema. Số tiền là số nguyên VND (bỏ dấu chấm phân cách nghìn). Không đoán: trường không có trên hóa đơn thì để null." },
        { type: "file", mediaType: "application/pdf", data: pdf, filename: "hoa-don.pdf" },
      ],
    }],
  });
  return aiResultToInvoice(output);
}
