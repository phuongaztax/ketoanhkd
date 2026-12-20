import type { LedgerBundle } from "@/lib/ledger-service";
import type { LedgerDoc } from "./ledger-docs";
import { formatDateVN } from "@/lib/tax/periods";
import { METHOD_LABEL } from "@/lib/ui/format";

export const COVER_SHEET = "Bia-so";

export type Cover = {
  holder: string;
  taxCode: string;
  owner: string;
  address: string;
  location: string;
  periodLabel: string;
  range: string;
  method: string;
  circular: string;
  books: { code: string; title: string }[];
};

/** Dữ liệu trang bìa của bộ sổ một kỳ: thông tin hộ, kỳ kế toán, danh mục sổ/tờ khai trong bộ. */
export function buildCover(b: LedgerBundle, docs: LedgerDoc[]): Cover {
  const c = b.customer;
  return {
    holder: c.name,
    taxCode: c.taxCode,
    owner: c.ownerName ?? "",
    address: c.address ?? "",
    location: c.businessLocation ?? c.address ?? "",
    periodLabel: b.period.label,
    range: `Từ ngày ${formatDateVN(b.period.start)} đến ngày ${formatDateVN(b.period.end)}`,
    method: METHOD_LABEL[c.taxMethod] ?? c.taxMethod,
    circular: "(Theo Thông tư số 152/2025/TT-BTC ngày 31/12/2025 của Bộ trưởng Bộ Tài chính)",
    books: docs.map((d) => ({ code: d.code, title: d.sheet.startsWith("S2d-") && d.sheet !== "S2d-HKD" ? `${d.title} (${d.sheet.slice(4)})` : d.title })),
  };
}
