import { describe, it, expect, beforeAll } from "vitest";
import { seededDb, customerId } from "./helpers/db";
import { getLedgers } from "@/lib/ledger-service";

beforeAll(async () => { await seededDb(); }, 60000);

describe("getLedgers đọc DB đã seed từ file mẫu", () => {
  it("KH01 Q4/2026 (khách khai năm vẫn xem được theo quý)", async () => {
    const r = await getLedgers(await customerId("KH01"), "2026-Q4");
    expect(r.result.s1a!.total).toBe(192_000_000);
    expect(r.result.annual!.revenue).toBe(752_000_000);
  });
  it("KH02 Q4/2026 tổng thuế 15.907.982", async () => {
    const r = await getLedgers(await customerId("KH02"), "2026-Q4");
    expect(r.result.taxTotal).toBe(15_907_982);
  });
  it("KH03 Q4/2026 tổng thuế 42.950.740, tồn kho, tiền", async () => {
    const r = await getLedgers(await customerId("KH03"), "2026-Q4");
    expect(r.result.taxTotal).toBe(42_950_740);
    expect(r.result.s2d![0].endValue).toBe(43_225_000);
    expect(r.result.s2e!.map((a) => a.closing)).toEqual([141_800_000, 395_322_000]);
  });
});
