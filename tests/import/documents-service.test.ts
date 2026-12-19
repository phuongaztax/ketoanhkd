import { describe, it, expect, beforeAll } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { seededDb, customerId } from "../helpers/db";
import { getDb, schema } from "@/db";
import { and, eq } from "drizzle-orm";
import { parseInvoiceXml } from "@/lib/import/invoice-xml";
import { saveDocuments, toDocInput } from "@/lib/documents-service";
import { getLedgers } from "@/lib/ledger-service";

beforeAll(async () => { await seededDb(); }, 60000);
const lan = async () => (await (await getDb()).select().from(schema.users).where(eq(schema.users.email, "lan@ketoanhkd.local")))[0];
const xml = (f: string) => fs.readFileSync(path.join(__dirname, "..", "fixtures", "files", f), "utf8");

describe("lưu chứng từ", () => {
  it("XML bán ra tự nhận là bán ra theo MST, vào sổ doanh thu nhóm mặc định", async () => {
    const id = await customerId("KH02");
    const before = (await getLedgers(id, "2026-Q4")).result.s2a!.groups.find((g) => g.code === "N4")!.revenue;
    const inv = await toDocInput(id, parseInvoiceXml(xml("hd-ban-ra.xml")), { defaultKind: "purchase", source: "xml" });
    expect(inv.kind).toBe("sale");
    const r = await saveDocuments(await lan(), id, [inv]);
    expect(r).toMatchObject({ saved: 1, duplicates: [] });
    const after = (await getLedgers(id, "2026-Q4")).result.s2a!.groups.find((g) => g.code === "N4")!.revenue;
    expect(after - before).toBe(11_400_000);
    const [doc] = await (await getDb()).select().from(schema.documents).where(and(eq(schema.documents.customerId, id), eq(schema.documents.number, "110")));
    const lines = await (await getDb()).select().from(schema.documentLines).where(eq(schema.documentLines.documentId, doc.id));
    expect(lines).toHaveLength(2);
  });
  it("nhập lại cùng hóa đơn (dù qua cách khác) bị chặn trùng", async () => {
    const id = await customerId("KH02");
    const inv = await toDocInput(id, parseInvoiceXml(xml("hd-ban-ra.xml")), { defaultKind: "sale", source: "excel" });
    const r = await saveDocuments(await lan(), id, [inv]);
    expect(r.saved).toBe(0);
    expect(r.duplicates).toEqual(["C26HPC-110"]);
  });
  it("XML mua vào nhận là mua vào, ghi chi phí", async () => {
    const id = await customerId("KH02");
    const inv = await toDocInput(id, parseInvoiceXml(xml("hd-mua-vao.xml")), { defaultKind: "sale", source: "xml" });
    expect(inv).toMatchObject({ kind: "purchase", direction: "expense" });
  });
  it("chứng từ thuộc kỳ đã khóa bị từ chối", async () => {
    const id = await customerId("KH02");
    const inv = await toDocInput(id, { ...parseInvoiceXml(xml("hd-mua-vao.xml")), number: "9999", date: "2026-08-01" }, { defaultKind: "purchase", source: "manual" });
    const r = await saveDocuments(await lan(), id, [inv]);
    expect(r.saved).toBe(0);
    expect(r.errors.join()).toMatch(/khóa/);
  });
  it("mã tài khoản thanh toán không tồn tại → lỗi", async () => {
    const id = await customerId("KH02");
    await expect(toDocInput(id, { ...parseInvoiceXml(xml("hd-mua-vao.xml")), payment: "ACB" }, { defaultKind: "purchase", source: "excel" })).rejects.toThrow(/ACB/);
  });
});
