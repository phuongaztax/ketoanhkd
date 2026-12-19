/** Lịch nhắc cố định theo quý (mục 7 đặc tả). Không gửi bù: chỉ đúng ngày mới có lần gửi. */
export type DueReminder = { periodKey: string; seq: 0 | 1 | 2 | 3 };

const QUARTER_END: Record<string, number> = { "03-31": 1, "06-30": 2, "09-30": 3, "12-31": 4 };
const REMIND_DAY: Record<string, 1 | 2 | 3> = { "05": 1, "10": 2, "15": 3 };

export function dueReminder(today: string): DueReminder | null {
  const y = +today.slice(0, 4), m = +today.slice(5, 7), d = today.slice(8, 10);
  const q = QUARTER_END[today.slice(5)];
  if (q) return { periodKey: `${y}-Q${q}`, seq: 0 };
  const seq = REMIND_DAY[d];
  if (seq && (m - 1) % 3 === 0) {
    // tháng đầu quý → nhắc cho quý vừa kết thúc
    return m === 1 ? { periodKey: `${y - 1}-Q4`, seq } : { periodKey: `${y}-Q${(m - 1) / 3}`, seq };
  }
  return null;
}

/** Hạn gửi chứng từ: ngày 15 tháng đầu quý sau (cũng là lần nhắc cuối). */
export function sendDeadline(periodKey: string): string {
  const y = +periodKey.slice(0, 4), q = +periodKey.slice(-1);
  return q === 4 ? `${y + 1}-01-15` : `${y}-${String(q * 3 + 1).padStart(2, "0")}-15`;
}
