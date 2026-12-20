import { describe, it, expect, beforeAll } from "vitest";
import ExcelJS from "exceljs";
import { seededDb, customerId } from "./helpers/db";
import { getLedgers } from "@/lib/ledger-service";
import { buildLedgerWorkbook } from "@/lib/export/excel";
import { buildDocs } from "@/lib/export/ledger-docs";
import { buildCover } from "@/lib/export/cover";

beforeAll(async () => { await seededDb(); }, 60000);

async function roundtrip(wb: ExcelJS.Workbook) {
  const back = new ExcelJS.Workbook();
  await back.xlsx.load((await wb.xlsx.writeBuffer()) as ArrayBuffer);
  return back;
}
function findRowValue(ws: ExcelJS.Worksheet, label: string): unknown {
  let v: unknown;
  ws.eachRow((row) => {
    row.eachCell((cell, col) => {
      if (v === undefined && String(cell.value ?? "").trim() === label) {
        for (let c = col + 1; c <= ws.columnCount; c++) { const x = row.getCell(c).value; if (typeof x === "number") { v = x; break; } }
      }
    });
  });
  return v;
}

describe("xuất Excel sổ và tờ khai", () => {
  it("KH02: S2a-HKD và 01/CNKD với tổng thuế đúng", async () => {
    const wb = await roundtrip(buildLedgerWorkbook(await getLedgers(await customerId("KH02"), "2026-Q4")));
    expect(wb.worksheets.map((w) => w.name)).toEqual(["Bia-so", "S2a-HKD", "01-CNKD"]);
    expect(findRowValue(wb.getWorksheet("S2a-HKD")!, "Tổng số thuế GTGT phải nộp")).toBe(9_792_000);
    expect(findRowValue(wb.getWorksheet("S2a-HKD")!, "Tổng số thuế TNCN phải nộp")).toBe(6_115_982);
    expect(findRowValue(wb.getWorksheet("01-CNKD")!, "TỔNG SỐ THUẾ PHẢI NỘP KỲ NÀY")).toBe(15_907_982);
  });
  it("KH03: S2b, S2c, S2d, S2e, 01/CNKD", async () => {
    const wb = await roundtrip(buildLedgerWorkbook(await getLedgers(await customerId("KH03"), "2026-Q4")));
    expect(wb.worksheets.map((w) => w.name)).toEqual(["Bia-so", "S2b-HKD", "S2c-HKD", "S2d-HKD", "S2e-HKD", "01-CNKD"]);
    expect(findRowValue(wb.getWorksheet("S2c-HKD")!, "4. Tổng số thuế TNCN phải nộp")).toBe(30_790_740);
    expect(findRowValue(wb.getWorksheet("01-CNKD")!, "TỔNG SỐ THUẾ PHẢI NỘP KỲ NÀY")).toBe(42_950_740);
  });
  it("KH01: S1a-HKD và 01/TKN-CNKD", async () => {
    const wb = await roundtrip(buildLedgerWorkbook(await getLedgers(await customerId("KH01"), "2026-Q4")));
    expect(wb.worksheets.map((w) => w.name)).toEqual(["Bia-so", "S1a-HKD", "01-TKN-CNKD"]);
    expect(findRowValue(wb.getWorksheet("S1a-HKD")!, "Tổng cộng")).toBe(192_000_000);
  });
});

describe("bìa sổ", () => {
  it("có thông tin hộ, kỳ và danh mục đúng các sổ trong bộ", async () => {
    const bundle = await getLedgers(await customerId("KH03"), "2026-Q4");
    const cover = buildCover(bundle, buildDocs(bundle));
    expect(cover.holder).toBe(bundle.customer.name);
    expect(cover.taxCode).toBe(bundle.customer.taxCode);
    expect(cover.periodLabel).toBe("Quý 4/2026");
    expect(cover.range).toBe("Từ ngày 01/10/2026 đến ngày 31/12/2026");
    expect(cover.books.map((x) => x.code)).toEqual(["S2b-HKD", "S2c-HKD", "S2d-HKD", "S2e-HKD", "01/CNKD"]);
  });
  it("sheet bìa trong Excel có tiêu đề SỔ KẾ TOÁN và tên hộ", async () => {
    const bundle = await getLedgers(await customerId("KH02"), "2026-Q4");
    const wb = await roundtrip(buildLedgerWorkbook(bundle));
    const texts: string[] = [];
    wb.getWorksheet("Bia-so")!.eachRow((r) => r.eachCell((c) => texts.push(String(c.value ?? ""))));
    expect(texts).toContain("SỔ KẾ TOÁN");
    expect(texts.some((t) => t.includes(bundle.customer.name.toUpperCase()))).toBe(true);
  });
});
