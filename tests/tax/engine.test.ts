import { describe, it, expect, beforeAll } from "vitest";
import { loadSample, type Sample } from "@/lib/sample/load-sample";
import { computeLedgers } from "@/lib/tax/engine";
import { defaultTaxParams } from "@/lib/tax/default-params";
import { periodRange } from "@/lib/tax/periods";
import { sampleInput } from "../fixtures/sample-input";

let s: Sample;
beforeAll(async () => { s = await loadSample(); });
const P = defaultTaxParams;

describe("KH01 — dưới ngưỡng (S1a-HKD, 01/TKN-CNKD)", () => {
  it("doanh thu quý, năm và kết luận khớp file mẫu", () => {
    const r = computeLedgers(sampleInput(s, "KH01"), P);
    expect(r.s1a!.total).toBe(192_000_000);
    expect(r.s1a!.rows).toHaveLength(3);
    expect(r.annual!.revenue).toBe(752_000_000);
    expect(r.annual!.exceeds).toBe(false);
    expect(r.vatTotal).toBe(0);
    expect(r.pitTotal).toBe(0);
  });
});

describe("KH02 — tỷ lệ % (S2a-HKD)", () => {
  it("doanh thu, GTGT, TNCN theo nhóm khớp file mẫu", () => {
    const r = computeLedgers(sampleInput(s, "KH02"), P);
    const g = Object.fromEntries(r.s2a!.groups.map((x) => [x.code, x]));
    expect(g.N4.revenue).toBe(384_000_000);
    expect(g.N1.revenue).toBe(72_000_000);
    expect(g.N4.vat).toBe(9_216_000);
    expect(g.N1.vat).toBe(576_000);
    expect(g.N4.pit).toBe(5_753_973);
    expect(g.N1.pit).toBe(362_009);
    expect(r.vatTotal).toBe(9_792_000);
    expect(r.pitTotal).toBe(6_115_982);
    expect(r.taxTotal).toBe(15_907_982);
  });
  it("giao dịch sao kê bật 'Đưa vào sổ doanh thu' được cộng vào nhóm ngành", () => {
    const input = sampleInput(s, "KH02");
    input.txns = [
      { date: "2026-12-20", description: "CK tiec", amountIn: 10_000_000, amountOut: 0, bankAccountId: 1, includeInRevenue: true, industryGroup: "N4" },
      { date: "2026-12-21", description: "CK khong tinh", amountIn: 5_000_000, amountOut: 0, bankAccountId: 1, includeInRevenue: false, industryGroup: null },
    ];
    const g = computeLedgers(input, P).s2a!.groups.find((x) => x.code === "N4")!;
    expect(g.revenue).toBe(394_000_000);
    expect(g.rows.some((x) => x.description === "CK tiec")).toBe(true);
  });
  it("không giảm GTGT 20% cho kỳ sau 31/12/2026", () => {
    const input = sampleInput(s, "KH02");
    input.period = periodRange("Q", 2027, 1);
    input.docs = input.docs.map((d) => ({ ...d, date: d.date.replace(/^2026-1(\d)/, (_, m) => `2027-0${+m + 1}`) }));
    input.customer.openingRevenueByGroup = {};
    input.customer.openingDate = "2026-12-31";
    const g = computeLedgers(input, P).s2a!.groups.find((x) => x.code === "N4")!;
    expect(g.vat).toBe(Math.round(g.revenue * 0.03));
  });
});

describe("KH03 — PP thu nhập (S2b–S2e)", () => {
  it("doanh thu, chi phí, thuế khớp file mẫu", () => {
    const r = computeLedgers(sampleInput(s, "KH03"), P);
    expect(r.s2b!.groups[0].revenue).toBe(1_520_000_000);
    expect(r.s2c!.revenue).toBe(1_520_000_000);
    expect(r.s2c!.costTotal).toBe(1_338_878_000);
    expect(r.s2c!.diff).toBe(181_122_000);
    expect(r.s2c!.rate).toBe(0.17);
    expect(r.vatTotal).toBe(12_160_000);
    expect(r.pitTotal).toBe(30_790_740);
    expect(r.taxTotal).toBe(42_950_740);
  });
  it("sổ kho S2d: giá xuất bình quân, tồn cuối", () => {
    const item = computeLedgers(sampleInput(s, "KH03"), P).s2d![0];
    expect(item.avgOutPrice).toBe(86_455);
    expect(item.endQty).toBe(500);
    expect(item.endValue).toBe(43_225_000);
    expect(Math.min(...item.rows.map((x) => x.balanceQty))).toBeGreaterThanOrEqual(0);
  });
  it("sổ tiền S2e: tiền mặt và VCB cuối kỳ", () => {
    const acc = Object.fromEntries(computeLedgers(sampleInput(s, "KH03"), P).s2e!.map((a) => [a.code, a]));
    expect(acc.TM.closing).toBe(141_800_000);
    expect(acc.VCB.closing).toBe(395_322_000);
  });
  it("S2e: tài khoản có sao kê đã duyệt trong kỳ thì dùng sao kê thay cho chứng từ", () => {
    const input = sampleInput(s, "KH03");
    input.txns = [{ date: "2026-10-05", description: "Nhan tien", amountIn: 1_000_000, amountOut: 0, bankAccountId: 1, includeInRevenue: false, industryGroup: null }];
    const vcb = computeLedgers(input, P).s2e!.find((a) => a.code === "VCB")!;
    expect(vcb.source).toBe("statement");
    expect(vcb.closing).toBe(301_000_000);
  });
});
