/** Sổ S3a-HKD — theo dõi nghĩa vụ thuế khác. Cột theo mẫu TT152: 5=1×3×4, 6=1×2, 7=5+6 (TTĐB/XNK), 8=1×2 (BVMT), 9=1×3×4 (tài nguyên), 10=1×3×4 (SDĐ). */
export type OtherTaxKind = "ttdb" | "bvmt" | "tai_nguyen" | "su_dung_dat";
export type OtherTaxEntry = { date: string; description: string; kind: OtherTaxKind; qty: number; absoluteRate: number; unitPrice: number; taxRate: number };
export type S3aRow = OtherTaxEntry & { c5: number; c6: number; c7: number; c8: number; c9: number; c10: number };
export type S3aTotals = { c5: number; c6: number; c7: number; c8: number; c9: number; c10: number };

export const OTHER_TAX_LABEL: Record<OtherTaxKind, string> = {
  ttdb: "Thuế TTĐB / XNK", bvmt: "Thuế bảo vệ môi trường", tai_nguyen: "Thuế tài nguyên", su_dung_dat: "Thuế sử dụng đất",
};

export function computeS3a(entries: OtherTaxEntry[]): { rows: S3aRow[]; totals: S3aTotals } {
  const rows = [...entries].sort((a, b) => a.date.localeCompare(b.date)).map((e) => {
    const pct = Math.round(e.qty * e.unitPrice * e.taxRate);
    const abs = Math.round(e.qty * e.absoluteRate);
    const r: S3aRow = { ...e, c5: 0, c6: 0, c7: 0, c8: 0, c9: 0, c10: 0 };
    if (e.kind === "ttdb") { r.c5 = pct; r.c6 = abs; r.c7 = pct + abs; }
    else if (e.kind === "bvmt") r.c8 = abs;
    else if (e.kind === "tai_nguyen") r.c9 = pct;
    else r.c10 = pct;
    return r;
  });
  const totals: S3aTotals = { c5: 0, c6: 0, c7: 0, c8: 0, c9: 0, c10: 0 };
  for (const r of rows) for (const k of Object.keys(totals) as (keyof S3aTotals)[]) totals[k] += r[k];
  return { rows, totals };
}
