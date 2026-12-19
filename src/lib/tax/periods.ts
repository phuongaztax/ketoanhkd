export type PeriodKind = "M" | "Q" | "Y";
export type Frequency = "month" | "quarter" | "year";
export type PeriodRange = { kind: PeriodKind; key: string; start: string; end: string; label: string };

const pad = (n: number) => String(n).padStart(2, "0");
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate(); // m: 1..12

export function periodRange(kind: PeriodKind, year: number, index: number): PeriodRange {
  if (kind === "M") {
    return { kind, key: `${year}-M${pad(index)}`, start: `${year}-${pad(index)}-01`, end: `${year}-${pad(index)}-${pad(lastDay(year, index))}`, label: `Tháng ${index}/${year}` };
  }
  if (kind === "Q") {
    const m1 = (index - 1) * 3 + 1, m3 = m1 + 2;
    return { kind, key: `${year}-Q${index}`, start: `${year}-${pad(m1)}-01`, end: `${year}-${pad(m3)}-${pad(lastDay(year, m3))}`, label: `Quý ${index}/${year}` };
  }
  return { kind: "Y", key: `${year}`, start: `${year}-01-01`, end: `${year}-12-31`, label: `Năm ${year}` };
}

export function parseKey(key: string): PeriodRange {
  const m = /^(\d{4})(?:-(M|Q)(\d{1,2}))?$/.exec(key);
  if (!m) throw new Error(`Kỳ không hợp lệ: ${key}`);
  return m[2] ? periodRange(m[2] as PeriodKind, +m[1], +m[3]) : periodRange("Y", +m[1], 1);
}

export function periodOfDate(freq: Frequency, date: string): PeriodRange {
  const y = +date.slice(0, 4), m = +date.slice(5, 7);
  if (freq === "month") return periodRange("M", y, m);
  if (freq === "quarter") return periodRange("Q", y, Math.ceil(m / 3));
  return periodRange("Y", y, 1);
}

export const freqKind = (f: Frequency): PeriodKind => (f === "month" ? "M" : f === "quarter" ? "Q" : "Y");

/** Hạn nộp tờ khai: tháng → ngày 20 tháng sau; quý → ngày cuối tháng đầu quý sau; năm → 31/01 năm sau. */
export function filingDeadline(p: PeriodRange): string {
  const y = +p.end.slice(0, 4), m = +p.end.slice(5, 7);
  const ny = m === 12 ? y + 1 : y, nm = m === 12 ? 1 : m + 1;
  if (p.kind === "M") return `${ny}-${pad(nm)}-20`;
  if (p.kind === "Q") return `${ny}-${pad(nm)}-${pad(lastDay(ny, nm))}`;
  return `${y + 1}-01-31`;
}

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** Ngày hôm nay theo giờ Việt Nam (yyyy-mm-dd). */
export function todayVN(now = new Date()): string {
  return new Date(now.getTime() + 7 * 3_600_000).toISOString().slice(0, 10);
}

export function formatDateVN(iso: string | null | undefined): string {
  if (!iso) return "";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}
