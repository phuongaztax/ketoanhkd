import type { ColumnMapping } from "@/db/schema";
import type { Cell } from "./sheet";
import { normalizeText, parseVnDate, parseVnNumber } from "./vn";

export type ParsedTxn = { date: string; description: string; amountIn: number; amountOut: number };

const SYN = {
  date: ["ngay giao dich", "ngay gd", "ngay hach toan", "ngay", "date", "transaction date"],
  description: ["noi dung", "dien giai", "mo ta", "chi tiet", "description", "remark"],
  amountIn: ["ghi co", "tien vao", "so tien ghi co", "phat sinh co", "credit", "co"],
  amountOut: ["ghi no", "tien ra", "so tien ghi no", "phat sinh no", "debit", "no"],
  amountSigned: ["so tien", "amount"],
};

/** Đoán dòng tiêu đề (1-based) và vị trí các cột của file sao kê. */
export function guessMapping(rows: Cell[][]): ColumnMapping | null {
  for (let i = 0; i < Math.min(rows.length, 40); i++) {
    const heads = (rows[i] ?? []).map(normalizeText);
    const find = (syns: string[], taken: number[]) => {
      for (const s of syns) {
        const idx = heads.findIndex((h, j) => !taken.includes(j) && (h === s || h.startsWith(s + " ") || h.startsWith(s + "(") || (s.length > 3 && h.startsWith(s))));
        if (idx >= 0) return idx;
      }
      return -1;
    };
    const date = find(SYN.date, []);
    if (date < 0) continue;
    const description = find(SYN.description, [date]);
    const amountIn = find(SYN.amountIn, [date, description]);
    const amountOut = find(SYN.amountOut, [date, description, amountIn]);
    if (description >= 0 && amountIn >= 0 && amountOut >= 0) return { headerRow: i + 1, date, description, amountOut, amountIn };
    const signed = find(SYN.amountSigned, [date, description]);
    if (description >= 0 && signed >= 0) return { headerRow: i + 1, date, description, amountIn: -1, amountOut: -1, amountSigned: signed };
  }
  return null;
}

/** Áp cách ghép cột: bỏ dòng không có ngày hợp lệ (dòng cộng, tiêu đề phụ) và dòng không phát sinh tiền. */
export function applyMapping(rows: Cell[][], m: ColumnMapping): ParsedTxn[] {
  const out: ParsedTxn[] = [];
  for (const r of rows.slice(m.headerRow)) {
    if (!r) continue;
    const date = parseVnDate(r[m.date]);
    if (!date) continue;
    let amountIn = 0, amountOut = 0;
    if (m.amountSigned != null && m.amountSigned >= 0) {
      const v = parseVnNumber(r[m.amountSigned]) ?? 0;
      if (v >= 0) amountIn = v; else amountOut = -v;
    } else {
      amountIn = Math.abs(parseVnNumber(r[m.amountIn]) ?? 0);
      amountOut = Math.abs(parseVnNumber(r[m.amountOut]) ?? 0);
    }
    if (!amountIn && !amountOut) continue;
    out.push({ date, description: String(r[m.description] ?? "").trim(), amountIn: Math.round(amountIn), amountOut: Math.round(amountOut) });
  }
  return out;
}
