import { describe, it, expect, beforeAll } from "vitest";
import { eq } from "drizzle-orm";
import { seededDb } from "./helpers/db";
import { getDb, schema as s } from "@/db";
import { verifyLogin, createSession, userFromToken } from "@/lib/auth-core";
import { createStaff, setUserActive, resetPassword, saveTaxParams, addGlobalRule, saveTemplate } from "@/lib/admin-service";
import { getTaxParams } from "@/lib/ledger-service";
import { defaultTaxParams } from "@/lib/tax/default-params";

let admin: typeof s.users.$inferSelect;
beforeAll(async () => {
  const db = await seededDb();
  [admin] = await db.select().from(s.users).where(eq(s.users.email, "admin@ketoanhkd.local"));
}, 60000);

describe("nhân viên", () => {
  it("thêm nhân viên, đăng nhập được; trùng email (khác hoa thường) bị chặn", async () => {
    const u = await createStaff(admin, { email: "Mai@KeToanHKD.local", name: "Mai", phone: "", role: "staff", password: "MatKhau@1" });
    expect(u.email).toBe("mai@ketoanhkd.local");
    expect(await verifyLogin("mai@ketoanhkd.local", "MatKhau@1")).not.toBeNull();
    await expect(createStaff(admin, { email: "MAI@ketoanhkd.local", name: "X", phone: "", role: "staff", password: "MatKhau@1" })).rejects.toThrow(/đã tồn tại/);
    await expect(createStaff(admin, { email: "b@x.vn", name: "B", phone: "", role: "staff", password: "123" })).rejects.toThrow(/8 ký tự/);
  });
  it("khóa nhân viên → phiên đăng nhập mất hiệu lực; không tự khóa chính mình", async () => {
    const db = await getDb();
    const [mai] = await db.select().from(s.users).where(eq(s.users.email, "mai@ketoanhkd.local"));
    const { token } = await createSession(mai.id);
    await setUserActive(admin, mai.id, false);
    expect(await userFromToken(token)).toBeNull();
    expect(await verifyLogin("mai@ketoanhkd.local", "MatKhau@1")).toBeNull();
    await expect(setUserActive(admin, admin.id, false)).rejects.toThrow(/chính mình/);
  });
  it("đặt lại mật khẩu", async () => {
    const db = await getDb();
    const [mai] = await db.select().from(s.users).where(eq(s.users.email, "mai@ketoanhkd.local"));
    await setUserActive(admin, mai.id, true);
    await resetPassword(admin, mai.id, "MoiMoi@22");
    expect(await verifyLogin("mai@ketoanhkd.local", "MatKhau@1")).toBeNull();
    expect(await verifyLogin("mai@ketoanhkd.local", "MoiMoi@22")).not.toBeNull();
  });
});

describe("tham số thuế", () => {
  it("bộ mới có hiệu lực từ ngày chọn, không ảnh hưởng kỳ trước", async () => {
    const next = { ...defaultTaxParams, threshold: 1_200_000_000, vatReduction: null };
    await saveTaxParams(admin, "2027-01-01", next, "Thử");
    expect((await getTaxParams("2027-03-31")).threshold).toBe(1_200_000_000);
    expect((await getTaxParams("2026-12-31")).threshold).toBe(1_000_000_000);
  });
  it("từ chối tham số sai (tỷ lệ > 100%, bậc không tăng dần, thiếu nhóm)", async () => {
    await expect(saveTaxParams(admin, "2027-06-01", { ...defaultTaxParams, groups: [{ ...defaultTaxParams.groups[0], vatRate: 5 }] }, "")).rejects.toThrow();
    await expect(saveTaxParams(admin, "2027-06-01", { ...defaultTaxParams, incomeBands: [...defaultTaxParams.incomeBands].reverse() }, "")).rejects.toThrow(/tăng dần/);
    await expect(saveTaxParams(admin, "2027-06-01", { ...defaultTaxParams, groups: [] }, "")).rejects.toThrow();
  });
});

describe("quy tắc & mẫu email", () => {
  it("thêm quy tắc chung; mẫu email phải có tiêu đề", async () => {
    const r = await addGlobalRule(admin, { pattern: "phi quan ly", direction: "out", category: "Chi phí khác", priority: 50 });
    expect(r.customerId).toBeNull();
    await expect(addGlobalRule(admin, { pattern: " ", direction: "out", category: "X", priority: 1 })).rejects.toThrow();
    await expect(saveTemplate(admin, "first", "", "body")).rejects.toThrow();
    await saveTemplate(admin, "first", "Tiêu đề {ky}", "Thân");
    const db = await getDb();
    const [t] = await db.select().from(s.emailTemplates).where(eq(s.emailTemplates.key, "first"));
    expect(t.subject).toBe("Tiêu đề {ky}");
  });
});
