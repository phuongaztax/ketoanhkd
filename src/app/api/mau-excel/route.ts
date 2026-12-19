import { invoiceTemplateWorkbook } from "@/lib/import/invoice-excel";
import { requireUser } from "@/lib/auth";

export async function GET() {
  await requireUser();
  const buf = await invoiceTemplateWorkbook().xlsx.writeBuffer();
  return new Response(buf, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="mau-nhap-chung-tu.xlsx"`,
    },
  });
}
