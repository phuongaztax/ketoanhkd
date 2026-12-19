import ExcelJS from "exceljs";

export type Cell = string | number | Date | null;

function plain(v: ExcelJS.CellValue): Cell {
  if (v == null) return null;
  if (v instanceof Date || typeof v === "number" || typeof v === "string") return v;
  if (typeof v === "boolean") return String(v);
  if (typeof v === "object") {
    if ("result" in v) return plain((v as { result: ExcelJS.CellValue }).result);
    if ("richText" in v) return (v as { richText: { text: string }[] }).richText.map((r) => r.text).join("");
    if ("text" in v) return String((v as { text: unknown }).text);
  }
  return String(v);
}

function parseCsv(text: string): Cell[][] {
  const delim = (text.split("\n")[0].match(/;/g)?.length ?? 0) > (text.split("\n")[0].match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: Cell[][] = [];
  let row: Cell[] = [], cur = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === delim) { row.push(cur); cur = ""; }
    else if (ch === "\n") { row.push(cur.replace(/\r$/, "")); rows.push(row); row = []; cur = ""; }
    else cur += ch;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows;
}

/** Đọc sheet đầu tiên (hoặc sheet tên `prefer`) của file .xlsx/.csv thành mảng dòng. */
export async function readSheetRows(buf: Buffer, fileName = "", prefer?: string): Promise<Cell[][]> {
  if (/\.csv$/i.test(fileName) || (buf[0] !== 0x50 && buf[1] !== 0x4b)) {
    return parseCsv(buf.toString("utf8").replace(/^\uFEFF/, ""));
  }
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as unknown as ArrayBuffer);
  const ws = (prefer && wb.getWorksheet(prefer)) || wb.worksheets[0];
  const rows: Cell[][] = [];
  ws.eachRow({ includeEmpty: true }, (row, r) => {
    const vals: Cell[] = [];
    for (let c = 1; c <= ws.columnCount; c++) vals.push(plain(row.getCell(c).value));
    rows[r - 1] = vals;
  });
  for (let i = 0; i < rows.length; i++) rows[i] ??= [];
  return rows;
}
