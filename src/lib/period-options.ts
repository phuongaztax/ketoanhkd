import { periodRange, freqKind, type Frequency, type PeriodRange, todayVN, parseKey } from "@/lib/tax/periods";
import { currentFilingPeriod } from "@/lib/periods-service";

/** Các kỳ cho ô chọn: kỳ khai của khách (năm nay, năm trước) và các quý (để xem sổ theo quý). */
export function periodOptions(freq: Frequency, today = todayVN()): PeriodRange[] {
  const y = +today.slice(0, 4);
  const kinds = freqKind(freq) === "M" ? ["M", "Q"] : freqKind(freq) === "Y" ? ["Y", "Q"] : ["Q"];
  const out: PeriodRange[] = [];
  for (const year of [y, y - 1]) {
    if (kinds.includes("Y")) out.push(periodRange("Y", year, 1));
    if (kinds.includes("Q")) for (let q = 4; q >= 1; q--) out.push(periodRange("Q", year, q));
    if (kinds.includes("M")) for (let m = 12; m >= 1; m--) out.push(periodRange("M", year, m));
  }
  return out.filter((p) => p.start <= today);
}

export function selectedPeriod(freq: Frequency, ky: string | string[] | undefined, today = todayVN()): PeriodRange {
  const v = Array.isArray(ky) ? ky[0] : ky;
  if (v) { try { return parseKey(v); } catch { /* bỏ qua */ } }
  return currentFilingPeriod(freq, today);
}
