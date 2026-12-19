import { describe, it, expect, beforeAll } from "vitest";
import { seededDb, customerId } from "./helpers/db";
import { getDb, schema } from "@/db";
import { eq } from "drizzle-orm";
import { importStatement, setRevenueFlag, approveTransactions, listTransactions } from "@/lib/bank/service";
import { getLedgers } from "@/lib/ledger-service";

beforeAll(async () => { await seededDb(); }, 60000);
const lan = async () => (await (await getDb()).select().from(schema.users).where(eq(schema.users.email, "lan@ketoanhkd.local")))[0];
const vcb = async (cid: number) => (await (await getDb()).select().from(schema.bankAccounts).where(eq(schema.bankAccounts.customerId, cid)))[0];

describe("sao kê → sổ", () => {
  it("nhập, tự phân loại, chưa duyệt thì chưa vào sổ", async () => {
    const id = await customerId("KH02");
    const acc = await vcb(id);
    const r = await importStatement(await lan(), id, acc.id, "vcb-12.xlsx", [
      { date: "2026-12-02", description: "CTY SAO MAI CK THANH TOAN TIEC", amountIn: 60_300_000, amountOut: 0 },
      { date: "2026-12-20", description: "KHACH CK TIEN AN", amountIn: 3_500_000, amountOut: 0 },
      { date: "2026-12-03", description: "Phi quan ly tai khoan", amountIn: 0, amountOut: 11_000 },
    ], { headerRow: 1, date: 0, description: 1, amountIn: 2, amountOut: 3 });
    expect(r.inserted).toBe(3);
    const txns = await listTransactions(id, "2026-12-01", "2026-12-31");
    expect(txns.find((t) => t.amountOut === 11_000)?.category).toBe("Phí ngân hàng");
    expect(txns.every((t) => !t.approved && !t.includeInRevenue)).toBe(true);
  });
  it("bật 'Đưa vào sổ doanh thu' cho giao dịch khớp hóa đơn → cảnh báo, cần xác nhận", async () => {
    const id = await customerId("KH02");
    const t = (await listTransactions(id, "2026-12-01", "2026-12-31")).find((x) => x.amountIn === 60_300_000)!;
    const w = await setRevenueFlag(await lan(), id, [t.id], true, "N4", false);
    expect(w.needsConfirm).toBe(true);
    expect(w.matches[0]).toMatch(/2K26HPC-105/);
    const t2 = (await listTransactions(id, "2026-12-01", "2026-12-31")).find((x) => x.id === t.id)!;
    expect(t2.includeInRevenue).toBe(false);
  });
  it("giao dịch không khớp: bật + duyệt → vào doanh thu S2a", async () => {
    const id = await customerId("KH02");
    const before = (await getLedgers(id, "2026-Q4")).result.s2a!.groups.find((g) => g.code === "N4")!.revenue;
    const t = (await listTransactions(id, "2026-12-01", "2026-12-31")).find((x) => x.amountIn === 3_500_000)!;
    const w = await setRevenueFlag(await lan(), id, [t.id], true, "N4", false);
    expect(w.needsConfirm).toBe(false);
    expect((await getLedgers(id, "2026-Q4")).result.s2a!.groups.find((g) => g.code === "N4")!.revenue).toBe(before);
    await approveTransactions(await lan(), id, [t.id], true);
    expect((await getLedgers(id, "2026-Q4")).result.s2a!.groups.find((g) => g.code === "N4")!.revenue).toBe(before + 3_500_000);
  });
  it("không ghi được vào kỳ đã khóa", async () => {
    const id = await customerId("KH02");
    const acc = await vcb(id);
    const r = await importStatement(await lan(), id, acc.id, "old.xlsx", [{ date: "2026-08-02", description: "x", amountIn: 1, amountOut: 0 }], { headerRow: 1, date: 0, description: 1, amountIn: 2, amountOut: 3 });
    expect(r.inserted).toBe(0);
    expect(r.skippedLocked).toBe(1);
  });
});
