import { describe, it, expect, beforeAll } from "vitest";
import { eq } from "drizzle-orm";
import { seededDb } from "./helpers/db";
import { getDb, schema as s } from "@/db";
import { verifyLogin, createSession, userFromToken } from "@/lib/auth-core";
import { createStaff, setUserActive, resetPassword, saveTaxParams, addGlobalRule, saveTemplate, deleteStaff, transferCustomers, staffUsage } from "@/lib/admin-service";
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

describe("xóa nhân viên & chuyển khách", () => {
  it("xóa được nhân viên chưa có dữ liệu; không tự xóa chính mình", async () => {
    const u = await createStaff(admin, { email: "tam@ketoanhkd.local", name: "Tâm", phone: "", role: "staff", password: "MatKhau@1" });
    expect((await staffUsage(u.id)).total).toBe(0);
    await deleteStaff(admin, u.id);
    const db = await getDb();
    expect(await db.select().from(s.users).where(eq(s.users.id, u.id))).toHaveLength(0);
    await expect(deleteStaff(admin, admin.id)).rejects.toThrow(/chính mình/);
  });
  it("nhân viên đang phụ trách khách / đã có dữ liệu thì không xóa được", async () => {
    const db = await getDb();
    const [lan] = await db.select().from(s.users).where(eq(s.users.email, "lan@ketoanhkd.local"));
    const usage = await staffUsage(lan.id);
    expect(usage.customers).toBeGreaterThan(0);
    await expect(deleteStaff(admin, lan.id)).rejects.toThrow(/phụ trách|dữ liệu/);
  });
  it("chuyển toàn bộ khách sang nhân viên khác; không chuyển sang tài khoản đã khóa", async () => {
    const db = await getDb();
    const [lan] = await db.select().from(s.users).where(eq(s.users.email, "lan@ketoanhkd.local"));
    const [hung] = await db.select().from(s.users).where(eq(s.users.email, "hung@ketoanhkd.local"));
    const before = (await staffUsage(lan.id)).customers;
    const moved = await transferCustomers(admin, lan.id, hung.id);
    expect(moved).toBe(before);
    expect((await staffUsage(lan.id)).customers).toBe(0);
    await setUserActive(admin, lan.id, false);
    await expect(transferCustomers(admin, hung.id, lan.id)).rejects.toThrow(/khóa/);
    await setUserActive(admin, lan.id, true);
    await transferCustomers(admin, hung.id, lan.id);
    await expect(transferCustomers(admin, lan.id, lan.id)).rejects.toThrow();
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
