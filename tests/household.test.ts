import { describe, it, expect, beforeAll } from "vitest";
import { eq } from "drizzle-orm";
import { seededDb, customerId } from "./helpers/db";
import { getDb, schema as s } from "@/db";
import { allowedMethods, ledgersFor, validateTaxChoice, groupFromRevenue, householdGroups } from "@/lib/tax/household";
import { defaultTaxParams } from "@/lib/tax/default-params";
import { computeLedgers } from "@/lib/tax/engine";
import { loadSample } from "@/lib/sample/load-sample";
import { sampleInput } from "./fixtures/sample-input";
import { saveCashRevenue, listCashRevenue } from "@/lib/cash-revenue-service";
import { getLedgers } from "@/lib/ledger-service";

describe("nhóm hộ → phương pháp → sổ", () => {
  it("nhóm 1 chỉ dưới ngưỡng, nhóm 2 chọn 1 trong 2, nhóm 3-4 chỉ PP thu nhập", () => {
    expect(allowedMethods(1)).toEqual(["exempt"]);
    expect(allowedMethods(2)).toEqual(["ratio", "income"]);
    expect(allowedMethods(3)).toEqual(["income"]);
    expect(allowedMethods(4)).toEqual(["income"]);
  });
  it("sổ tương ứng phương pháp", () => {
    expect(ledgersFor("exempt").map((l) => l.code)).toEqual(["S1a-HKD"]);
    expect(ledgersFor("ratio").map((l) => l.code)).toEqual(["S2a-HKD"]);
    expect(ledgersFor("income").map((l) => l.code)).toEqual(["S2b-HKD", "S2c-HKD", "S2d-HKD", "S2e-HKD"]);
  });
  it("từ chối tổ hợp nhóm/phương pháp sai", () => {
    expect(() => validateTaxChoice(1, "ratio")).toThrow(/Nhóm 1/);
    expect(() => validateTaxChoice(3, "ratio")).toThrow(/Nhóm 3/);
    expect(() => validateTaxChoice(5, "income")).toThrow(/nhóm hộ/i);
    expect(() => validateTaxChoice(2, "income")).not.toThrow();
    expect(() => validateTaxChoice(2, "ratio")).not.toThrow();
  });
  it("xếp nhóm theo doanh thu năm và mô tả nhóm theo tham số", () => {
    const P = defaultTaxParams;
    expect(groupFromRevenue(P, 800_000_000)).toBe(1);
    expect(groupFromRevenue(P, 1_000_000_000)).toBe(1);
    expect(groupFromRevenue(P, 2_000_000_000)).toBe(2);
    expect(groupFromRevenue(P, 3_500_000_000)).toBe(3);
    expect(groupFromRevenue(P, 60_000_000_000)).toBe(4);
    expect(householdGroups(P).map((g) => g.group)).toEqual([1, 2, 3, 4]);
    expect(householdGroups(P)[0].label).toMatch(/1 tỷ/);
  });
});

describe("thuế suất PP thu nhập lấy theo nhóm hộ", () => {
  it("nhóm 3 → 17% dù chưa nhập doanh thu dự kiến", async () => {
    const sample = await loadSample();
    const input = sampleInput(sample, "KH03");
    input.customer.expectedAnnualRevenue = 0;
    input.customer.revenueGroup = 3;
    expect(computeLedgers(input, defaultTaxParams).s2c!.rate).toBe(0.17);
    input.customer.revenueGroup = 2;
    expect(computeLedgers(input, defaultTaxParams).s2c!.rate).toBe(0.15);
  });
});

describe("nhập doanh thu tiền mặt", () => {
  it("dòng thuộc kỳ đã khóa báo lỗi kèm số dòng, dòng khác vẫn lưu", async () => {
    const id = await customerId("KH02");
    const db = await getDb();
    const locked = (await db.select().from(s.periods).where(eq(s.periods.status, "da_xong"))).find((x) => x.customerId === id)!;
    expect(locked).toBeDefined();
    const r = await saveCashRevenue(lan, id, [
      { date: "2027-04-20", description: "ok", industryGroup: "N4", amount: 1000 },
      { date: locked.start, description: "khóa", industryGroup: "N4", amount: 1000 },
    ]);
    expect(r.saved).toBe(1);
    expect(r.failed).toEqual([1]);
    expect(r.errors[0]).toMatch(/^Dòng 2:/);
  });

  let lan: typeof s.users.$inferSelect;
  let hung: typeof s.users.$inferSelect;
  beforeAll(async () => {
    const db = await seededDb();
    [lan] = await db.select().from(s.users).where(eq(s.users.email, "lan@ketoanhkd.local"));
    [hung] = await db.select().from(s.users).where(eq(s.users.email, "hung@ketoanhkd.local"));
  }, 60000);

  it("nhiều dòng vào sổ S2a theo nhóm ngành", async () => {
    const id = await customerId("KH02");
    const r = await saveCashRevenue(lan, id, [
      { date: "2027-01-10", description: "Bán hàng tiền mặt ngày 10/01", industryGroup: "N4", amount: 5_000_000 },
      { date: "2027-01-11", description: "", industryGroup: "N1", amount: 2_000_000 },
    ]);
    expect(r).toEqual({ saved: 2, errors: [], failed: [] });
    const b = await getLedgers(id, "2027-Q1");
    const g = Object.fromEntries(b.result.s2a!.groups.map((x) => [x.code, x]));
    expect(g.N4.revenue).toBe(5_000_000);
    expect(g.N1.revenue).toBe(2_000_000);
    expect(g.N1.rows[0].description).toBe("Doanh thu bán hàng thu tiền mặt");
    const list = await listCashRevenue(id, "2027-01-01", "2027-03-31");
    expect(list.map((x) => x.amount)).toEqual([5_000_000, 2_000_000]);
  });

  it("PP thu nhập: vào S2b và sổ tiền mặt S2e", async () => {
    const id = await customerId("KH03");
    await saveCashRevenue(hung, id, [{ date: "2027-02-01", description: "Bán lẻ", industryGroup: null, amount: 3_000_000 }]);
    const b = await getLedgers(id, "2027-Q1");
    expect(b.result.s2b!.groups[0].revenue).toBe(3_000_000);
    const cash = b.result.s2e!.find((a) => a.code === "TM")!;
    expect(cash.totalIn).toBe(3_000_000);
  });

  it("từ chối số tiền ≤ 0, ngày trống và nhóm ngành khách không đăng ký", async () => {
    const id = await customerId("KH03");
    const r = await saveCashRevenue(hung, id, [
      { date: "2027-02-02", description: "x", industryGroup: null, amount: 0 },
      { date: "", description: "x", industryGroup: null, amount: 1000 },
      { date: "2027-02-02", description: "x", industryGroup: "N4", amount: 1000 },
    ]);
    expect(r.saved).toBe(0);
    expect(r.errors).toHaveLength(3);
    expect(r.errors[2]).toMatch(/^Dòng 3: .*N4/);
    expect(r.failed).toEqual([0, 1, 2]);
  });
});
