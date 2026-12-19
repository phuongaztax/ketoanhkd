import { describe, it, expect, beforeAll } from "vitest";
import { eq } from "drizzle-orm";
import { seededDb, customerId } from "./helpers/db";
import { getDb, schema as s } from "@/db";
import { computeS3a } from "@/lib/tax/s3a";
import { getLedgers } from "@/lib/ledger-service";
import { buildDocs } from "@/lib/export/ledger-docs";
import { addOtherTax, deleteOtherTax } from "@/lib/other-tax-service";
import { setPeriodStatus, ensurePeriod } from "@/lib/periods-service";

describe("computeS3a", () => {
  it("thuế tài nguyên = lượng × giá tính thuế × thuế suất (ví dụ trong file mẫu)", () => {
    const r = computeS3a([{ date: "2026-12-31", description: "Khai thác cát 100 m³", kind: "tai_nguyen", qty: 100, absoluteRate: 0, unitPrice: 150000, taxRate: 0.15 }]);
    expect(r.rows[0].c9).toBe(2_250_000);
    expect(r.totals).toEqual({ c5: 0, c6: 0, c7: 0, c8: 0, c9: 2_250_000, c10: 0 });
  });
  it("TTĐB: (5)=1×3×4, (6)=1×2, (7)=5+6; BVMT (8)=1×2", () => {
    const r = computeS3a([
      { date: "2026-10-01", description: "Bia", kind: "ttdb", qty: 10, absoluteRate: 1000, unitPrice: 20000, taxRate: 0.65 },
      { date: "2026-10-02", description: "Xăng", kind: "bvmt", qty: 100, absoluteRate: 2000, unitPrice: 0, taxRate: 0 },
    ]);
    expect(r.rows[0]).toMatchObject({ c5: 130_000, c6: 10_000, c7: 140_000, c8: 0 });
    expect(r.rows[1]).toMatchObject({ c7: 0, c8: 200_000 });
    expect(r.totals.c7).toBe(140_000);
  });
});

describe("S3a trong sổ", () => {
  let admin: typeof s.users.$inferSelect;
  beforeAll(async () => {
    const db = await seededDb();
    [admin] = await db.select().from(s.users).where(eq(s.users.email, "admin@ketoanhkd.local"));
  }, 60000);

  it("không phát sinh → không có S3a; có phát sinh trong kỳ → thêm sheet S3a-HKD", async () => {
    const kh03 = await customerId("KH03");
    expect(buildDocs(await getLedgers(kh03, "2026-Q4")).map((d) => d.sheet)).not.toContain("S3a-HKD");
    await addOtherTax(admin, kh03, { date: "2026-12-31", description: "Khai thác cát", kind: "tai_nguyen", qty: 100, absoluteRate: 0, unitPrice: 150000, taxRate: 0.15 });
    await addOtherTax(admin, kh03, { date: "2027-01-05", description: "Kỳ khác", kind: "tai_nguyen", qty: 1, absoluteRate: 0, unitPrice: 1, taxRate: 1 });
    const b = await getLedgers(kh03, "2026-Q4");
    expect(b.otherTaxes).toHaveLength(1);
    const docs = buildDocs(b);
    const s3a = docs.find((d) => d.sheet === "S3a-HKD")!;
    expect(s3a.rows.at(-1)!.cells).toContain(2_250_000);
    // tờ khai vẫn ở cuối
    expect(docs.at(-1)!.sheet).toBe("01-CNKD");
  });

  it("kỳ đã khóa → không thêm/xóa được", async () => {
    const kh02 = await customerId("KH02");
    // Q3/2026 của mẫu đã ở trạng thái Đã xong
    await expect(addOtherTax(admin, kh02, { date: "2026-08-01", description: "x", kind: "bvmt", qty: 1, absoluteRate: 1, unitPrice: 0, taxRate: 0 })).rejects.toThrow(/khóa/i);
    const db = await getDb();
    const [row] = await db.select().from(s.otherTaxEntries).where(eq(s.otherTaxEntries.date, "2027-01-05"));
    const p = await ensurePeriod(row.customerId, "2027-Q1");
    await setPeriodStatus(admin, p.id, "da_xong");
    await expect(deleteOtherTax(admin, row.customerId, row.id)).rejects.toThrow(/khóa/i);
  });
});
