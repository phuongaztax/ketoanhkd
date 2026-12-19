import { normalizeText } from "@/lib/import/vn";

export type Rule = { customerId: number | null; pattern: string; direction: "in" | "out" | "any"; category: string; priority: number };

/** Phân loại giao dịch: quy tắc riêng của khách trước, rồi quy tắc chung; trong mỗi nhóm theo priority tăng dần. */
export function classify(t: { description: string; amountIn: number; amountOut: number }, rules: Rule[], customerId: number): string | null {
  const text = normalizeText(t.description);
  const dir = t.amountIn > 0 ? "in" : "out";
  const ordered = [
    ...rules.filter((r) => r.customerId === customerId).sort((a, b) => a.priority - b.priority),
    ...rules.filter((r) => r.customerId == null).sort((a, b) => a.priority - b.priority),
  ];
  for (const r of ordered) {
    if (r.direction !== "any" && r.direction !== dir) continue;
    const alts = r.pattern.split("|").map((p) => normalizeText(p)).filter(Boolean);
    if (alts.some((p) => new RegExp(`(^|[^a-z0-9])${p.replace(/[.*+?^${}()[\]\\]/g, "\\$&")}([^a-z0-9]|$)`).test(text))) return r.category;
  }
  return null;
}
