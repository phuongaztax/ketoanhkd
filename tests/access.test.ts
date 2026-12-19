import { describe, it, expect, beforeAll } from "vitest";
import { seededDb, customerId } from "./helpers/db";
import { getDb, schema } from "@/db";
import { eq } from "drizzle-orm";
import { canAccessCustomer, visibleCustomerIds } from "@/lib/access";
import { verifyLogin } from "@/lib/auth-core";

beforeAll(async () => { await seededDb(); }, 60000);
const user = async (email: string) => (await (await getDb()).select().from(schema.users).where(eq(schema.users.email, email)))[0];

describe("phân quyền theo khách được giao", () => {
  it("nhân viên chỉ truy cập khách được giao", async () => {
    const lan = await user("lan@ketoanhkd.local");
    expect(await canAccessCustomer(lan, await customerId("KH01"))).toBe(true);
    expect(await canAccessCustomer(lan, await customerId("KH03"))).toBe(false);
    expect((await visibleCustomerIds(lan))!.length).toBe(2);
  });
  it("quản trị truy cập mọi khách", async () => {
    const admin = await user("admin@ketoanhkd.local");
    expect(await canAccessCustomer(admin, await customerId("KH03"))).toBe(true);
    expect(await visibleCustomerIds(admin)).toBeNull();
  });
  it("tài khoản bị khóa không truy cập được", async () => {
    const lan = await user("lan@ketoanhkd.local");
    expect(await canAccessCustomer({ ...lan, active: false }, await customerId("KH01"))).toBe(false);
  });
});

describe("đăng nhập", () => {
  it("đúng mật khẩu trả về user, sai trả null, email không phân biệt hoa thường", async () => {
    expect((await verifyLogin("Admin@KeToanHKD.local", "Admin@123"))?.role).toBe("admin");
    expect(await verifyLogin("admin@ketoanhkd.local", "sai")).toBeNull();
  });
});
