import { describe, it, expect, beforeAll } from "vitest";
import { seededDb, customerId } from "./helpers/db";
import { getDb, schema } from "@/db";
import { and, eq } from "drizzle-orm";
import { setPeriodStatus, assertPeriodWritable, ensurePeriod, markReceived, isReceived, PeriodLockedError } from "@/lib/periods-service";

beforeAll(async () => { await seededDb(); }, 60000);
const user = async (email: string) => (await (await getDb()).select().from(schema.users).where(eq(schema.users.email, email)))[0];

describe("khóa kỳ", () => {
  it("kỳ Q3 đã xong → ghi chứng từ ngày trong Q3 bị từ chối; ngày Q4 được phép", async () => {
    const id = await customerId("KH02");
    await expect(assertPeriodWritable(id, "2026-08-15")).rejects.toBeInstanceOf(PeriodLockedError);
    await expect(assertPeriodWritable(id, "2026-11-15")).resolves.toBeUndefined();
  });
  it("nhân viên không mở lại được kỳ đã xong; quản trị mở lại phải có lý do", async () => {
    const id = await customerId("KH02");
    const lan = await user("lan@ketoanhkd.local");
    const admin = await user("admin@ketoanhkd.local");
    const p = await ensurePeriod(id, "2026-Q3");
    await expect(setPeriodStatus(lan, p.id, "dang_lam")).rejects.toThrow(/quản trị/);
    await expect(setPeriodStatus(admin, p.id, "dang_lam")).rejects.toThrow(/lý do/);
    await setPeriodStatus(admin, p.id, "dang_lam", "Sửa sai hóa đơn");
    await expect(assertPeriodWritable(id, "2026-08-15")).resolves.toBeUndefined();
    const logs = await (await getDb()).select().from(schema.auditLogs).where(and(eq(schema.auditLogs.action, "reopen_period"), eq(schema.auditLogs.entityId, String(p.id))));
    expect(logs).toHaveLength(1);
  });
});

describe("đã nhận chứng từ theo quý", () => {
  it("khách khai quý: chuyển kỳ sang 'Đã nhận' đánh dấu nhận chứng từ quý", async () => {
    const id = await customerId("KH02");
    const lan = await user("lan@ketoanhkd.local");
    const p = await ensurePeriod(id, "2027-Q1");
    expect(await isReceived(id, "2027-Q1")).toBe(false);
    await setPeriodStatus(lan, p.id, "da_nhan");
    expect(await isReceived(id, "2027-Q1")).toBe(true);
  });
  it("khách khai năm: đánh dấu riêng theo quý", async () => {
    const id = await customerId("KH01");
    const lan = await user("lan@ketoanhkd.local");
    expect(await isReceived(id, "2026-Q4")).toBe(false);
    await markReceived(lan, id, "2026-Q4", true);
    expect(await isReceived(id, "2026-Q4")).toBe(true);
    await markReceived(lan, id, "2026-Q4", false);
    expect(await isReceived(id, "2026-Q4")).toBe(false);
  });
});

import { currentFilingPeriod } from "@/lib/periods-service";
describe("kỳ đang làm", () => {
  it("kỳ trước còn hạn nộp thì vẫn là kỳ đang làm, hết hạn thì sang kỳ hiện tại", () => {
    expect(currentFilingPeriod("quarter", "2026-12-20").key).toBe("2026-Q4");
    expect(currentFilingPeriod("quarter", "2027-01-10").key).toBe("2026-Q4");
    expect(currentFilingPeriod("quarter", "2027-02-01").key).toBe("2027-Q1");
    expect(currentFilingPeriod("month", "2027-01-15").key).toBe("2026-M12");
    expect(currentFilingPeriod("year", "2026-12-20").key).toBe("2026");
  });
});
