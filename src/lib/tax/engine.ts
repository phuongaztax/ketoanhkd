import type { TaxParams, IndustryGroup } from "./types";
import { addDays, type PeriodRange } from "./periods";
import { incomeBandForGroup } from "./household";

export type TaxMethod = "exempt" | "ratio" | "income";

export type EngineDoc = {
  id: number;
  kind: "sale" | "purchase" | "other";
  direction: "revenue" | "expense";
  date: string;
  series: string;
  number: string;
  description: string;
  industryGroup: string | null;
  costCategory: string | null;
  subtotal: number;
  total: number;
  paymentMethod: string; // cash | bank:<id> | none
  lines: { inventoryItemId: number | null; qty: number | null; amount: number }[];
};

export type EngineTxn = {
  date: string;
  description: string;
  amountIn: number;
  amountOut: number;
  bankAccountId: number;
  includeInRevenue: boolean;
  industryGroup: string | null;
};

export type EngineInput = {
  customer: {
    taxMethod: TaxMethod;
    industryGroups: string[];
    expectedAnnualRevenue: number;
    /** Nhóm hộ 1–4; có thì bậc thuế suất PP thu nhập lấy theo nhóm, không thì theo doanh thu dự kiến. */
    revenueGroup?: number;
    openingDate: string;
    openingCash: number;
    openingRevenueByGroup: Record<string, number>;
  };
  banks: { id: number; code: string; bankName: string; openingBalance: number }[];
  inventory: { id: number; name: string; unit: string; openingQty: number; openingUnitPrice: number }[];
  period: PeriodRange;
  /** Chứng từ sau ngày chốt số dư đến hết kỳ (engine tự lọc). */
  docs: EngineDoc[];
  /** Giao dịch sao kê ĐÃ DUYỆT sau ngày chốt số dư đến hết kỳ. */
  txns: EngineTxn[];
};

export type RevenueRow = { ref: string; date: string; description: string; amount: number; source: "doc" | "bank" };

export type GroupResult = {
  code: string;
  name: string;
  rows: RevenueRow[];
  revenue: number;
  vatRate: number; // tỷ lệ hiệu lực sau giảm
  vat: number;
  // PP tỷ lệ
  ytdRevenue: number;
  thresholdShare: number;
  pitBase: number;
  pitRate: number;
  pitYtd: number;
  pitPrior: number;
  pit: number;
};

export type CashRow = { ref: string; date: string; description: string; in: number; out: number };
export type CashAccount = { code: string; title: string; opening: number; rows: CashRow[]; totalIn: number; totalOut: number; closing: number; source: "docs" | "statement" };

export type InventoryRow = { ref: string; date: string; description: string; unitPrice: number; inQty: number; inValue: number; outQty: number; outValue: number; balanceQty: number };
export type InventoryResult = {
  itemId: number; name: string; unit: string;
  openingQty: number; openingUnitPrice: number; openingValue: number;
  rows: InventoryRow[];
  inQty: number; inValue: number; outQty: number; outValue: number;
  avgOutPrice: number; endQty: number; endValue: number;
};

export type LedgerResult = {
  method: TaxMethod;
  period: PeriodRange;
  s1a?: { rows: RevenueRow[]; total: number };
  annual?: { priorRevenue: number; periodRevenue: number; revenue: number; threshold: number; exceeds: boolean };
  s2a?: { groups: GroupResult[] };
  s2b?: { groups: GroupResult[] };
  s2c?: {
    revenue: number;
    costs: { code: string; name: string; amount: number }[];
    costTotal: number; diff: number; rate: number; bandLabel: string; pit: number;
  };
  s2d?: InventoryResult[];
  s2e?: CashAccount[];
  vatTotal: number;
  pitTotal: number;
  taxTotal: number;
  warnings: string[];
};

const docRef = (d: EngineDoc) => [d.series, d.number].filter(Boolean).join("-");

export function groupOf(params: TaxParams, code: string): IndustryGroup {
  const g = params.groups.find((x) => x.code === code);
  if (!g) throw new Error(`Không có nhóm ngành ${code} trong tham số thuế`);
  return g;
}

/** Tỷ lệ GTGT hiệu lực của nhóm trong kỳ (đã tính giảm theo NĐ 174/2025 nếu còn hiệu lực). */
export function effectiveVatRate(params: TaxParams, g: IndustryGroup, periodEnd: string): number {
  const red = params.vatReduction && g.vatReducible && periodEnd <= params.vatReduction.until ? params.vatReduction.rate : 0;
  return g.vatRate * (1 - red);
}

function revenueItems(input: EngineInput, from: string, to: string) {
  const def = input.customer.industryGroups[0] ?? "N6";
  const items: (RevenueRow & { group: string })[] = [];
  for (const d of input.docs) {
    if (d.direction !== "revenue" || d.date < from || d.date > to || d.date <= input.customer.openingDate) continue;
    items.push({ ref: docRef(d), date: d.date, description: d.description, amount: d.total, source: "doc", group: d.industryGroup ?? def });
  }
  for (const t of input.txns) {
    if (!t.includeInRevenue || t.date < from || t.date > to || t.date <= input.customer.openingDate) continue;
    items.push({ ref: "Sao kê", date: t.date, description: t.description, amount: t.amountIn, source: "bank", group: t.industryGroup ?? def });
  }
  return items.sort((a, b) => a.date.localeCompare(b.date));
}

function sumByGroup(items: { group: string; amount: number }[]) {
  const m: Record<string, number> = {};
  for (const i of items) m[i.group] = (m[i.group] ?? 0) + i.amount;
  return m;
}

/** Doanh thu lũy kế từ đầu năm đến hết ngày `to`, theo nhóm (gồm số liệu đầu năm nhập tay). */
function ytdByGroup(input: EngineInput, to: string): Record<string, number> {
  const year = input.period.start.slice(0, 4);
  const res: Record<string, number> = {};
  if (input.customer.openingDate.slice(0, 4) === year && input.customer.openingDate <= to) {
    for (const [k, v] of Object.entries(input.customer.openingRevenueByGroup)) res[k] = (res[k] ?? 0) + v;
  }
  if (to < `${year}-01-01`) return res;
  for (const [k, v] of Object.entries(sumByGroup(revenueItems(input, `${year}-01-01`, to)))) res[k] = (res[k] ?? 0) + v;
  return res;
}

/** TNCN PP tỷ lệ trên doanh thu lũy kế: ngưỡng phân bổ theo tỷ trọng từng nhóm. */
function pitRatioByGroup(params: TaxParams, ytd: Record<string, number>) {
  const total = Object.values(ytd).reduce((a, b) => a + b, 0);
  const out: Record<string, { share: number; base: number; pit: number }> = {};
  for (const [code, rev] of Object.entries(ytd)) {
    const share = total === 0 ? 0 : (params.threshold * rev) / total;
    const base = Math.max(0, rev - share);
    out[code] = { share, base, pit: Math.round(base * groupOf(params, code).pitRate) };
  }
  return out;
}

function buildGroups(input: EngineInput, params: TaxParams, withPit: boolean): GroupResult[] {
  const { start, end } = input.period;
  const items = revenueItems(input, start, end);
  const codes = [...new Set([...input.customer.industryGroups, ...items.map((i) => i.group)])];
  const ytd = withPit ? pitRatioByGroup(params, ytdByGroup(input, end)) : {};
  const prior = withPit ? pitRatioByGroup(params, ytdByGroup(input, addDays(start, -1))) : {};
  const ytdRev = withPit ? ytdByGroup(input, end) : {};
  return codes.map((code) => {
    const g = groupOf(params, code);
    const rows = items.filter((i) => i.group === code).map(({ group: _g, ...r }) => r);
    const revenue = rows.reduce((a, r) => a + r.amount, 0);
    const vatRate = effectiveVatRate(params, g, end);
    const pitYtd = ytd[code]?.pit ?? 0;
    const pitPrior = prior[code]?.pit ?? 0;
    return {
      code, name: g.name, rows, revenue, vatRate,
      vat: Math.round(revenue * vatRate),
      ytdRevenue: ytdRev[code] ?? 0,
      thresholdShare: ytd[code]?.share ?? 0,
      pitBase: ytd[code]?.base ?? 0,
      pitRate: g.pitRate,
      pitYtd, pitPrior,
      pit: withPit ? Math.max(0, pitYtd - pitPrior) : 0,
    };
  }).filter((g) => g.rows.length > 0 || input.customer.industryGroups.includes(g.code));
}

function incomeRate(params: TaxParams, expected: number) {
  let band = params.incomeBands[0];
  for (const b of params.incomeBands) if (expected >= b.from) band = b;
  return band;
}

function buildCosts(input: EngineInput, params: TaxParams) {
  const { start, end } = input.period;
  return params.costCategories.map((c) => ({
    code: c.code,
    name: c.name,
    amount: input.docs
      .filter((d) => d.direction === "expense" && d.costCategory === c.code && d.date >= start && d.date <= end && d.date > input.customer.openingDate)
      .reduce((a, d) => a + d.total, 0),
  }));
}

function inventoryMoves(input: EngineInput, itemId: number, from: string, to: string) {
  const res: { doc: EngineDoc; qty: number; amount: number; dir: "in" | "out" }[] = [];
  for (const d of input.docs) {
    if (d.date < from || d.date > to || d.date <= input.customer.openingDate) continue;
    for (const l of d.lines) {
      if (l.inventoryItemId !== itemId || !l.qty) continue;
      res.push({ doc: d, qty: l.qty, amount: l.amount, dir: d.direction === "expense" ? "in" : "out" });
    }
  }
  return res.sort((a, b) => a.doc.date.localeCompare(b.doc.date) || (a.dir === "in" ? -1 : 1));
}

/** Bình quân cả kỳ: tồn đầu + nhập trong khoảng → giá xuất. */
function averageSpan(openQty: number, openValue: number, moves: ReturnType<typeof inventoryMoves>) {
  const inQty = moves.filter((m) => m.dir === "in").reduce((a, m) => a + m.qty, 0);
  const inValue = moves.filter((m) => m.dir === "in").reduce((a, m) => a + m.amount, 0);
  const outQty = moves.filter((m) => m.dir === "out").reduce((a, m) => a + m.qty, 0);
  const avg = openQty + inQty === 0 ? 0 : Math.round((openValue + inValue) / (openQty + inQty));
  const outValue = avg * outQty;
  return { inQty, inValue, outQty, outValue, avg, endQty: openQty + inQty - outQty, endValue: openValue + inValue - outValue };
}

function buildInventory(input: EngineInput): InventoryResult[] {
  const { start, end } = input.period;
  return input.inventory.map((item) => {
    const open0Value = item.openingQty * item.openingUnitPrice;
    const before = averageSpan(item.openingQty, open0Value, inventoryMoves(input, item.id, "0000-01-01", addDays(start, -1)));
    const openingQty = before.endQty, openingValue = before.endValue;
    const moves = inventoryMoves(input, item.id, start, end);
    const span = averageSpan(openingQty, openingValue, moves);
    let bal = openingQty;
    const rows: InventoryRow[] = moves.map((m) => {
      bal += m.dir === "in" ? m.qty : -m.qty;
      const unitPrice = m.dir === "in" ? Math.round(m.amount / m.qty) : span.avg;
      return {
        ref: docRef(m.doc), date: m.doc.date, description: m.doc.description, unitPrice,
        inQty: m.dir === "in" ? m.qty : 0, inValue: m.dir === "in" ? m.amount : 0,
        outQty: m.dir === "out" ? m.qty : 0, outValue: m.dir === "out" ? span.avg * m.qty : 0,
        balanceQty: bal,
      };
    });
    return {
      itemId: item.id, name: item.name, unit: item.unit,
      openingQty, openingUnitPrice: openingQty ? Math.round(openingValue / openingQty) : item.openingUnitPrice, openingValue,
      rows, inQty: span.inQty, inValue: span.inValue, outQty: span.outQty, outValue: span.outValue,
      avgOutPrice: span.avg, endQty: span.endQty, endValue: span.endValue,
    };
  });
}

function cashRows(input: EngineInput, account: "cash" | number, from: string, to: string): { rows: CashRow[]; source: "docs" | "statement" } {
  const inRange = (d: string) => d >= from && d <= to && d > input.customer.openingDate;
  if (account !== "cash") {
    const txns = input.txns.filter((t) => t.bankAccountId === account && inRange(t.date));
    if (txns.length) {
      return {
        source: "statement",
        rows: txns.sort((a, b) => a.date.localeCompare(b.date)).map((t) => ({ ref: "Sao kê", date: t.date, description: t.description, in: t.amountIn, out: t.amountOut })),
      };
    }
  }
  const pm = account === "cash" ? "cash" : `bank:${account}`;
  return {
    source: "docs",
    rows: input.docs
      .filter((d) => d.paymentMethod === pm && inRange(d.date))
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((d) => ({ ref: docRef(d), date: d.date, description: d.description, in: d.direction === "revenue" ? d.total : 0, out: d.direction === "expense" ? d.total : 0 })),
  };
}

function buildCash(input: EngineInput): CashAccount[] {
  const { start, end } = input.period;
  const accounts: { key: "cash" | number; code: string; title: string; opening0: number }[] = [
    { key: "cash", code: "TM", title: "Tiền mặt", opening0: input.customer.openingCash },
    ...input.banks.map((b) => ({ key: b.id as number, code: b.code, title: `Tiền gửi không kỳ hạn — ${b.bankName}`, opening0: b.openingBalance })),
  ];
  return accounts.map((a) => {
    const before = cashRows(input, a.key, "0000-01-01", addDays(start, -1)).rows;
    const opening = a.opening0 + before.reduce((s, r) => s + r.in - r.out, 0);
    const { rows, source } = cashRows(input, a.key, start, end);
    const totalIn = rows.reduce((s, r) => s + r.in, 0), totalOut = rows.reduce((s, r) => s + r.out, 0);
    return { code: a.code, title: a.title, opening, rows, totalIn, totalOut, closing: opening + totalIn - totalOut, source };
  });
}

/** Tính toàn bộ sổ và số thuế của một khách trong một kỳ theo phương pháp của khách. */
export function computeLedgers(input: EngineInput, params: TaxParams): LedgerResult {
  const { period, customer } = input;
  const warnings: string[] = [];
  const base = { method: customer.taxMethod, period, warnings };

  if (customer.taxMethod === "exempt") {
    const rows = revenueItems(input, period.start, period.end).map(({ group: _g, ...r }) => r);
    const total = rows.reduce((a, r) => a + r.amount, 0);
    const ytd = Object.values(ytdByGroup(input, period.end)).reduce((a, b) => a + b, 0);
    const exceeds = ytd > params.threshold;
    if (exceeds) warnings.push("Doanh thu lũy kế năm đã vượt ngưỡng — cần chuyển sang kê khai 01/CNKD.");
    return { ...base, s1a: { rows, total }, annual: { priorRevenue: ytd - total, periodRevenue: total, revenue: ytd, threshold: params.threshold, exceeds }, vatTotal: 0, pitTotal: 0, taxTotal: 0 };
  }

  if (customer.taxMethod === "ratio") {
    const groups = buildGroups(input, params, true);
    const vatTotal = groups.reduce((a, g) => a + g.vat, 0);
    const pitTotal = groups.reduce((a, g) => a + g.pit, 0);
    return { ...base, s2a: { groups }, vatTotal, pitTotal, taxTotal: vatTotal + pitTotal };
  }

  const groups = buildGroups(input, params, false);
  const revenue = groups.reduce((a, g) => a + g.revenue, 0);
  const costs = buildCosts(input, params);
  const costTotal = costs.reduce((a, c) => a + c.amount, 0);
  const diff = revenue - costTotal;
  const band = customer.revenueGroup && customer.revenueGroup >= 2
    ? incomeBandForGroup(params, customer.revenueGroup)
    : incomeRate(params, customer.expectedAnnualRevenue);
  const pit = Math.round(Math.max(0, diff) * band.rate);
  const vatTotal = groups.reduce((a, g) => a + g.vat, 0);
  const uncategorized = input.docs.filter((d) => d.direction === "expense" && !d.costCategory && d.date >= period.start && d.date <= period.end);
  if (uncategorized.length) warnings.push(`${uncategorized.length} chứng từ chi chưa chọn khoản mục chi phí — chưa được tính vào S2c.`);
  return {
    ...base,
    s2b: { groups },
    s2c: { revenue, costs, costTotal, diff, rate: band.rate, bandLabel: band.label, pit },
    s2d: buildInventory(input),
    s2e: buildCash(input),
    vatTotal, pitTotal: pit, taxTotal: vatTotal + pit,
  };
}
