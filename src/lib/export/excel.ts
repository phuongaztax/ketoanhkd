import ExcelJS from "exceljs";
import type { LedgerBundle } from "@/lib/ledger-service";
import { buildDocs, type LedgerDoc } from "./ledger-docs";

const FONT = "Times New Roman";
const NUM_FMT = '#,##0;(#,##0);"-"';
const thin = { style: "thin" as const, color: { argb: "FF999999" } };
const box = { top: thin, left: thin, bottom: thin, right: thin };

function writeDoc(wb: ExcelJS.Workbook, d: LedgerDoc) {
  const ws = wb.addWorksheet(d.sheet, { pageSetup: { paperSize: 9, orientation: d.columns.length > 6 ? "landscape" : "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
  const n = d.columns.length;
  ws.columns = d.columns.map((c) => ({ width: c.width ?? (c.num ? 18 : 14) }));
  const merged = (text: string, opts: Partial<ExcelJS.Font> = {}, align: ExcelJS.Alignment["horizontal"] = "center") => {
    const r = ws.addRow([text]);
    ws.mergeCells(r.number, 1, r.number, n);
    r.getCell(1).font = { name: FONT, size: 11, ...opts };
    r.getCell(1).alignment = { horizontal: align, wrapText: true };
    return r;
  };
  merged(`Mẫu số ${d.code}`, { bold: true }, "right");
  merged(d.subtitle, { italic: true, size: 9 }, "right");
  if (d.draft) merged("BỐ CỤC MÔ PHỎNG — đối chiếu mẫu gốc trước khi nộp", { bold: true, color: { argb: "FFB45309" } });
  ws.addRow([]);
  merged(d.title, { bold: true, size: 14 });
  ws.addRow([]);
  for (const [k, v] of d.info) {
    const r = ws.addRow([`${k}: ${v}`]);
    ws.mergeCells(r.number, 1, r.number, n);
    r.getCell(1).font = { name: FONT, size: 11 };
  }
  ws.addRow([]);
  const head = ws.addRow(d.columns.map((c) => c.label));
  head.eachCell((c) => { c.font = { name: FONT, bold: true }; c.alignment = { horizontal: "center", vertical: "middle", wrapText: true }; c.border = box; c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEFEDE6" } }; });
  if (d.colLetters) {
    const l = ws.addRow(d.colLetters);
    l.eachCell((c) => { c.font = { name: FONT, italic: true, size: 9 }; c.alignment = { horizontal: "center" }; c.border = box; });
  }
  for (const row of d.rows) {
    if (row.kind === "group") {
      const g = ws.addRow([row.cells.filter((v) => v !== null).join(" — ")]);
      ws.mergeCells(g.number, 1, g.number, n);
      g.getCell(1).font = { name: FONT, size: 11, bold: true };
      g.getCell(1).border = box;
      continue;
    }
    const r = ws.addRow(row.cells.map((v) => (v === null ? null : v)));
    for (let i = 1; i <= n; i++) {
      const c = r.getCell(i);
      c.border = box;
      c.font = { name: FONT, size: 11, bold: row.kind === "total" || row.kind === "grand" };
      if (typeof c.value === "number" && d.columns[i - 1]?.num) c.numFmt = NUM_FMT;
      if (d.columns[i - 1]?.width) c.alignment = { wrapText: true, vertical: "top" };
    }
    if (row.kind === "grand") r.eachCell((c) => (c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE4EFE9" } }));
  }
  ws.addRow([]);
  for (const note of d.notes ?? []) merged(`Ghi chú: ${note}`, { italic: true, size: 9 }, "left");
  ws.addRow([]);
  const sign = (text: string, f: Partial<ExcelJS.Font>) => {
    const r = ws.addRow([]);
    const from = Math.max(1, n - 2);
    ws.mergeCells(r.number, from, r.number, n);
    r.getCell(from).value = text;
    r.getCell(from).font = { name: FONT, ...f };
    r.getCell(from).alignment = { horizontal: "center" };
  };
  sign("Ngày ...... tháng ...... năm ......", { italic: true });
  sign(d.signer, { bold: true });
  sign("(Ký, họ tên, đóng dấu nếu có)", { italic: true, size: 9 });
  return ws;
}

/** Workbook gồm các sổ và tờ khai của kỳ, đúng phương pháp tính thuế của khách. */
export function buildLedgerWorkbook(b: LedgerBundle): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Sổ HKD";
  for (const d of buildDocs(b)) writeDoc(wb, d);
  return wb;
}
