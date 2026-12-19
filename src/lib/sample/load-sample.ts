import path from "node:path";
import ExcelJS from "exceljs";

export const SAMPLE_XLSX = path.join(process.cwd(), "docs", "specs", "mau-test-so-to-khai-HKD-Q4-2026.xlsx");

export type SampleDoc = {
  customerCode: string;
  type: "BR" | "MV" | "CTK";
  series: string;
  number: string;
  date: string; // yyyy-mm-dd
  partner: string;
  partnerTaxCode: string;
  description: string;
  industryGroup: string | null;
  costCategory: string | null;
  subtotal: number;
  vat: number;
  payment: string; // TM | VCB | Không
  /** số lượng xi măng nếu là dòng hàng tồn kho (theo diễn giải) */
  inventoryQty: number | null;
};

export type SampleCustomer = {
  code: string; name: string; taxCode: string; address: string; group: string;
  method: "exempt" | "ratio" | "income";
  priorRevenue: number | null; expectedAnnual: number;
};

export type Sample = {
  customers: SampleCustomer[];
  docs: SampleDoc[];
  kh02PriorByGroup: Record<string, number>;
  kh03Opening: { cash: number; vcb: number; xmQty: number; xmPrice: number };
  expected: Record<string, Record<string, number | string>>;
};

function cellValue(v: ExcelJS.CellValue): unknown {
  if (v && typeof v === "object" && "result" in v) return (v as { result: unknown }).result;
  if (v && typeof v === "object" && "richText" in v) return (v as { richText: { text: string }[] }).richText.map((r) => r.text).join("");
  return v;
}
const str = (v: ExcelJS.CellValue) => {
  const x = cellValue(v);
  return x == null ? "" : String(x).trim();
};
const num = (v: ExcelJS.CellValue) => Number(cellValue(v) ?? 0) || 0;
const isoDate = (v: ExcelJS.CellValue) => {
  const d = cellValue(v) as Date;
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
};

/** Đọc file Excel mẫu thử (docs/specs) thành dữ liệu chuẩn hóa — dùng cho seed và kiểm thử chấp nhận. */
export async function loadSample(file = SAMPLE_XLSX): Promise<Sample> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(file);

  const kt = wb.getWorksheet("KhachTest")!;
  const methodOf = (s: string): SampleCustomer["method"] =>
    s.startsWith("Không") ? "exempt" : s.startsWith("Tỷ lệ") ? "ratio" : "income";
  const customers: SampleCustomer[] = [4, 5, 6].map((r) => ({
    code: str(kt.getCell(`A${r}`).value),
    name: str(kt.getCell(`B${r}`).value),
    taxCode: str(kt.getCell(`C${r}`).value),
    address: str(kt.getCell(`D${r}`).value),
    group: str(kt.getCell(`E${r}`).value),
    method: methodOf(str(kt.getCell(`F${r}`).value)),
    priorRevenue: cellValue(kt.getCell(`G${r}`).value) == null ? null : num(kt.getCell(`G${r}`).value),
    expectedAnnual: num(kt.getCell(`H${r}`).value),
  }));
  const kh02PriorByGroup: Record<string, number> = {};
  for (const r of [10, 11]) kh02PriorByGroup[str(kt.getCell(`A${r}`).value)] = num(kt.getCell(`C${r}`).value);
  const kh03Opening = {
    cash: num(kt.getCell("C16").value),
    vcb: num(kt.getCell("C17").value),
    xmQty: num(kt.getCell("C18").value),
    xmPrice: num(kt.getCell("C19").value),
  };

  const ct = wb.getWorksheet("ChungTu")!;
  const docs: SampleDoc[] = [];
  ct.eachRow((row, r) => {
    if (r < 5) return;
    const code = str(row.getCell(1).value);
    if (!code) return;
    const description = str(row.getCell(8).value);
    const m = /^Xi măng PCB40 ([\d.]+) bao/.exec(description);
    docs.push({
      customerCode: code,
      type: str(row.getCell(2).value) as SampleDoc["type"],
      series: str(row.getCell(3).value),
      number: str(row.getCell(4).value),
      date: isoDate(row.getCell(5).value),
      partner: str(row.getCell(6).value),
      partnerTaxCode: str(row.getCell(7).value),
      description,
      industryGroup: str(row.getCell(9).value) || null,
      costCategory: str(row.getCell(10).value) || null,
      subtotal: num(row.getCell(11).value),
      vat: num(row.getCell(12).value),
      payment: str(row.getCell(14).value),
      inventoryQty: m ? Number(m[1].replace(/\./g, "")) : null,
    });
  });

  const kq = wb.getWorksheet("KetQua")!;
  const expected: Sample["expected"] = {};
  kq.eachRow((row, r) => {
    if (r < 4) return;
    const k = str(row.getCell(1).value);
    if (!k) return;
    (expected[k] ??= {})[str(row.getCell(2).value)] = cellValue(row.getCell(3).value) as number | string;
  });

  return { customers, docs, kh02PriorByGroup, kh03Opening, expected };
}
