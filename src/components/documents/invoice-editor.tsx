"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveEditedDocument, type EditorPayload } from "@/app/actions/documents";
import type { DocKind } from "@/lib/documents-service";

export type DocOptions = {
  groups: { code: string; name: string }[];
  costs: { code: string; name: string }[];
  banks: { id: number; code: string; bankName: string }[];
  items: { id: number; name: string; unit: string }[];
  customerTaxCode: string;
  customerName: string;
};

export const KIND_LABEL: Record<DocKind, string> = { sale: "Hóa đơn bán ra", purchase: "Hóa đơn mua vào", other: "Chứng từ khác" };

const n = (v: string) => {
  const x = Number(v.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(x) ? x : 0;
};
const show = (v: number | null | undefined) => (v == null ? "" : v.toLocaleString("vi-VN"));

export function emptyPayload(kind: DocKind = "purchase"): EditorPayload {
  return {
    templateCode: "", series: "", number: "", date: new Date().toISOString().slice(0, 10),
    sellerName: "", sellerTaxCode: "", sellerAddress: "", buyerName: "", buyerTaxCode: "",
    description: "", subtotal: 0, vat: 0, total: 0, lines: [], kindHint: kind,
    industryGroup: null, costCategory: null, payment: "TM", errors: [], kind, source: "manual",
  };
}

export function InvoiceEditor({ customerId, options, initial, docId, readOnly, onSaved }: {
  customerId: number; options: DocOptions; initial: EditorPayload; docId?: number | null; readOnly?: boolean; onSaved?: () => void;
}) {
  const [d, setD] = useState<EditorPayload>(initial);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const set = <K extends keyof EditorPayload>(k: K, v: EditorPayload[K]) => { setD((x) => ({ ...x, [k]: v })); setOk(false); };
  const isRevenue = d.kind === "sale" || (d.kind === "other" && !!d.industryGroup && !d.costCategory);
  const partnerIsBuyer = d.kind === "sale";
  const linesTotal = d.lines.reduce((a, l) => a + l.amount, 0);
  const linesVat = d.lines.reduce((a, l) => a + l.vatAmount, 0);

  function setLine(i: number, patch: Partial<EditorPayload["lines"][number]>) {
    setD((x) => {
      const lines = x.lines.map((l, j) => {
        if (j !== i) return l;
        const nl = { ...l, ...patch };
        if (("qty" in patch || "unitPrice" in patch) && nl.qty != null && nl.unitPrice != null) nl.amount = Math.round(nl.qty * nl.unitPrice);
        return nl;
      });
      return { ...x, lines };
    });
  }
  function syncTotals() {
    setD((x) => ({ ...x, subtotal: linesTotal, vat: linesVat, total: linesTotal + linesVat }));
  }
  function save() {
    setError(null);
    start(async () => {
      const r = await saveEditedDocument(customerId, docId ?? null, d);
      if (r.error) setError(r.error);
      else { setOk(true); router.refresh(); onSaved?.(); }
    });
  }

  const F = "grid grid-cols-6 gap-3";
  return (
    <div className="space-y-4">
      <fieldset disabled={readOnly || pending} className="space-y-4">
        <div className={F}>
          <div className="col-span-2"><label className="label">Loại chứng từ</label>
            <select className="input" value={d.kind} onChange={(e) => set("kind", e.target.value as DocKind)}>
              {Object.entries(KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div><label className="label">Ký hiệu mẫu</label><input className="input" value={d.templateCode} onChange={(e) => set("templateCode", e.target.value)} /></div>
          <div><label className="label">Ký hiệu</label><input className="input" value={d.series} onChange={(e) => set("series", e.target.value)} /></div>
          <div><label className="label">Số {d.kind === "other" ? "chứng từ" : "hóa đơn *"}</label><input className="input" value={d.number} onChange={(e) => set("number", e.target.value)} /></div>
          <div><label className="label">Ngày *</label><input type="date" className="input" value={d.date ?? ""} onChange={(e) => set("date", e.target.value)} /></div>
        </div>
        <div className={F}>
          {partnerIsBuyer ? (
            <>
              <div className="col-span-3"><label className="label">Người mua</label><input className="input" value={d.buyerName} onChange={(e) => set("buyerName", e.target.value)} /></div>
              <div><label className="label">MST người mua</label><input className="input font-mono" value={d.buyerTaxCode} onChange={(e) => set("buyerTaxCode", e.target.value)} /></div>
            </>
          ) : (
            <>
              <div className="col-span-3"><label className="label">{d.kind === "other" ? "Đối tác / người nhận" : "Người bán"}</label><input className="input" value={d.sellerName} onChange={(e) => set("sellerName", e.target.value)} /></div>
              <div><label className="label">MST người bán</label><input className="input font-mono" value={d.sellerTaxCode} onChange={(e) => set("sellerTaxCode", e.target.value)} /></div>
            </>
          )}
          <div className="col-span-2"><label className="label">Thanh toán qua</label>
            <select className="input" value={d.payment ?? "Không"} onChange={(e) => set("payment", e.target.value)}>
              <option value="TM">Tiền mặt</option>
              {options.banks.map((b) => <option key={b.id} value={b.code}>{b.code} — {b.bankName}</option>)}
              <option value="Không">Không chi/thu tiền (khấu hao, công nợ...)</option>
            </select>
          </div>
        </div>
        <div className={F}>
          <div className="col-span-4"><label className="label">Diễn giải</label><input className="input" value={d.description} onChange={(e) => set("description", e.target.value)} /></div>
          {d.kind === "other" && (
            <div className="col-span-2"><label className="label">Chứng từ khác là</label>
              <select className="input" value={d.industryGroup && !d.costCategory ? "rev" : "exp"} onChange={(e) => {
                if (e.target.value === "rev") setD((x) => ({ ...x, industryGroup: x.industryGroup ?? options.groups[0]?.code ?? null, costCategory: null }));
                else setD((x) => ({ ...x, industryGroup: null, costCategory: x.costCategory ?? "f" }));
              }}>
                <option value="rev">Doanh thu</option><option value="exp">Chi phí</option>
              </select>
            </div>
          )}
        </div>
        <div className={F}>
          {isRevenue ? (
            <div className="col-span-3"><label className="label">Nhóm ngành (doanh thu)</label>
              <select className="input" value={d.industryGroup ?? ""} onChange={(e) => set("industryGroup", e.target.value || null)}>
                <option value="">— Nhóm mặc định của khách —</option>
                {options.groups.map((g) => <option key={g.code} value={g.code}>{g.code} — {g.name}</option>)}
              </select>
            </div>
          ) : (
            <div className="col-span-3"><label className="label">Khoản mục chi phí (sổ S2c)</label>
              <select className="input" value={d.costCategory ?? ""} onChange={(e) => set("costCategory", e.target.value || null)}>
                <option value="">— Chưa phân loại —</option>
                {options.costs.map((c) => <option key={c.code} value={c.code}>{c.code}) {c.name}</option>)}
              </select>
            </div>
          )}
        </div>

        <div className="rounded-md border border-line">
          <div className="flex items-center justify-between border-b border-line bg-paper px-3 py-2 text-xs font-semibold uppercase text-muted">
            Dòng hàng (không bắt buộc — cần khi theo dõi hàng tồn S2d)
            <span className="flex gap-2">
              {d.lines.length > 0 && <button type="button" className="btn btn-sm" onClick={syncTotals}>Lấy tổng từ dòng hàng</button>}
              <button type="button" className="btn btn-sm" onClick={() => setD((x) => ({ ...x, lines: [...x.lines, { itemName: "", unit: "", qty: null, unitPrice: null, amount: 0, vatRate: null, vatAmount: 0, inventoryItemId: null }] }))}>+ Thêm dòng</button>
            </span>
          </div>
          {d.lines.length > 0 && (
            <table className="tbl">
              <thead><tr><th>Tên hàng</th><th>ĐVT</th><th className="text-right">SL</th><th className="text-right">Đơn giá</th><th className="text-right">Thành tiền</th><th>TS</th><th className="text-right">Thuế</th><th>Mặt hàng kho</th><th></th></tr></thead>
              <tbody>{d.lines.map((l, i) => (
                <tr key={i}>
                  <td><input className="input" value={l.itemName} onChange={(e) => setLine(i, { itemName: e.target.value })} /></td>
                  <td className="w-20"><input className="input" value={l.unit ?? ""} onChange={(e) => setLine(i, { unit: e.target.value })} /></td>
                  <td className="w-24"><input className="input num" value={show(l.qty)} onChange={(e) => setLine(i, { qty: e.target.value ? n(e.target.value) : null })} /></td>
                  <td className="w-32"><input className="input num" value={show(l.unitPrice)} onChange={(e) => setLine(i, { unitPrice: e.target.value ? n(e.target.value) : null })} /></td>
                  <td className="w-36"><input className="input num" value={show(l.amount)} onChange={(e) => setLine(i, { amount: n(e.target.value) })} /></td>
                  <td className="w-20"><input className="input" value={l.vatRate ?? ""} onChange={(e) => setLine(i, { vatRate: e.target.value || null })} /></td>
                  <td className="w-32"><input className="input num" value={show(l.vatAmount)} onChange={(e) => setLine(i, { vatAmount: n(e.target.value) })} /></td>
                  <td className="w-44">
                    <select className="input" value={l.inventoryItemId ?? ""} onChange={(e) => setLine(i, { inventoryItemId: e.target.value ? Number(e.target.value) : null })}>
                      <option value="">—</option>
                      {options.items.map((it) => <option key={it.id} value={it.id}>{it.name} ({it.unit})</option>)}
                    </select>
                  </td>
                  <td><button type="button" className="btn btn-sm btn-danger" onClick={() => setD((x) => ({ ...x, lines: x.lines.filter((_, j) => j !== i) }))}>×</button></td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </div>

        <div className="grid grid-cols-6 gap-3">
          <div className="col-span-3" />
          <div><label className="label">Tiền hàng</label><input className="input num" value={show(d.subtotal)} onChange={(e) => { const v = n(e.target.value); setD((x) => ({ ...x, subtotal: v, total: v + x.vat })); }} /></div>
          <div><label className="label">Thuế GTGT</label><input className="input num" value={show(d.vat)} onChange={(e) => { const v = n(e.target.value); setD((x) => ({ ...x, vat: v, total: x.subtotal + v })); }} /></div>
          <div><label className="label">Tổng thanh toán</label><input className="input num font-semibold" value={show(d.total)} onChange={(e) => set("total", n(e.target.value))} /></div>
        </div>
      </fieldset>
      {error && <p className="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
      {ok && <p className="rounded-md bg-brand-soft px-3 py-2 text-sm text-brand">Đã lưu chứng từ.</p>}
      {!readOnly && <div className="flex justify-end"><button className="btn btn-primary" onClick={save} disabled={pending}>{pending ? "Đang lưu…" : docId ? "Lưu thay đổi" : "Lưu chứng từ"}</button></div>}
    </div>
  );
}
