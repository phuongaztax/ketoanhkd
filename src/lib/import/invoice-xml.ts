import { XMLParser } from "fast-xml-parser";
import { parseVnNumber, parseVnDate } from "./vn";
import { emptyInvoice, validateInvoice, type ParsedInvoice } from "./types";

const parser = new XMLParser({ ignoreAttributes: true, parseTagValue: false, trimValues: true, removeNSPrefix: true, isArray: (name) => name === "HHDVu" });
const txt = (v: unknown) => (v == null ? "" : typeof v === "object" ? "" : String(v).trim());

/** Đọc XML hóa đơn điện tử theo định dạng chuẩn của cơ quan thuế (HDon/DLHDon/TTChung/NDHDon). */
export function parseInvoiceXml(xml: string): ParsedInvoice {
  let doc: Record<string, unknown>;
  try { doc = parser.parse(xml); } catch { throw new Error("File XML không đọc được."); }
  const hdon = (doc.HDon ?? (doc as Record<string, Record<string, unknown>>).TDiep?.DLieu ?? null) as Record<string, unknown> | null;
  const root = (hdon?.HDon ?? hdon) as Record<string, unknown> | null;
  const dl = root?.DLHDon as Record<string, Record<string, unknown>> | undefined;
  if (!dl?.TTChung || !dl?.NDHDon) throw new Error("File XML không phải hóa đơn điện tử (thiếu DLHDon/TTChung/NDHDon).");
  const tt = dl.TTChung, nd = dl.NDHDon as Record<string, Record<string, unknown>>;
  const nban = nd.NBan ?? {}, nmua = nd.NMua ?? {}, tToan = nd.TToan ?? {};
  const items = ((nd.DSHHDVu as Record<string, unknown> | undefined)?.HHDVu ?? []) as Record<string, unknown>[];
  const inv = emptyInvoice();
  inv.templateCode = txt(tt.KHMSHDon);
  inv.series = txt(tt.KHHDon);
  inv.number = txt(tt.SHDon);
  inv.date = parseVnDate(txt(tt.NLap));
  inv.sellerName = txt(nban.Ten); inv.sellerTaxCode = txt(nban.MST); inv.sellerAddress = txt(nban.DChi);
  inv.buyerName = txt(nmua.Ten) || txt(nmua.HVTNMHang); inv.buyerTaxCode = txt(nmua.MST);
  inv.lines = items
    .filter((h) => txt(h.TChat) !== "4") // 4 = dòng ghi chú
    .map((h) => ({
      itemName: txt(h.THHDVu), unit: txt(h.DVTinh) || null,
      qty: parseVnNumber(txt(h.SLuong)), unitPrice: parseVnNumber(txt(h.DGia)),
      amount: Math.round(parseVnNumber(txt(h.ThTien)) ?? 0),
      vatRate: txt(h.TSuat) || null, vatAmount: Math.round(parseVnNumber(txt(h.TThue)) ?? 0),
    }));
  inv.subtotal = Math.round(parseVnNumber(txt(tToan.TgTCThue)) ?? inv.lines.reduce((a, l) => a + l.amount, 0));
  inv.vat = Math.round(parseVnNumber(txt(tToan.TgTThue)) ?? 0);
  inv.total = Math.round(parseVnNumber(txt(tToan.TgTTTBSo)) ?? inv.subtotal + inv.vat);
  inv.description = inv.lines.map((l) => l.itemName).filter(Boolean).slice(0, 3).join(", ") + (inv.lines.length > 3 ? "…" : "");
  inv.errors = validateInvoice(inv);
  return inv;
}
