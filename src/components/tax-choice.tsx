"use client";
import { useState } from "react";
import { allowedMethods, ledgersFor, METHOD_SHORT, FORM_FOR } from "@/lib/tax/household";
import type { TaxMethod } from "@/lib/tax/engine";

type GroupInfo = { group: 1 | 2 | 3 | 4; label: string; note: string };

/** Chọn nhóm hộ → (nhóm 2) chọn phương pháp → xem bộ sổ phải lập. Gửi revenueGroup + taxMethod. */
export function TaxChoice({ groups, initialGroup, initialMethod }: { groups: GroupInfo[]; initialGroup: number; initialMethod: TaxMethod }) {
  const [group, setGroup] = useState(initialGroup);
  const [method, setMethod] = useState<TaxMethod>(allowedMethods(initialGroup).includes(initialMethod) ? initialMethod : allowedMethods(initialGroup)[0]);
  const pickGroup = (g: number) => {
    setGroup(g);
    const allowed = allowedMethods(g);
    if (!allowed.includes(method)) setMethod(allowed[0]);
  };
  const ledgers = ledgersFor(method);
  return (
    <div className="space-y-4">
      <input type="hidden" name="revenueGroup" value={group} />
      <input type="hidden" name="taxMethod" value={method} />
      <div className="grid grid-cols-4 gap-3">
        {groups.map((g) => (
          <label key={g.group} className={`cursor-pointer rounded-lg border p-3 text-sm ${group === g.group ? "border-brand bg-brand-soft" : "border-line hover:bg-paper"}`}>
            <span className="flex items-center gap-2 font-semibold">
              <input type="radio" name="_group" checked={group === g.group} onChange={() => pickGroup(g.group)} /> Nhóm {g.group}
            </span>
            <span className="mt-1 block">{g.label}</span>
            <span className="block text-xs text-muted">{g.note}</span>
          </label>
        ))}
      </div>

      {group === 2 && (
        <div>
          <div className="label">Phương pháp tính thuế (hộ nhóm 2 được chọn 1 trong 2)</div>
          <div className="grid grid-cols-2 gap-3">
            {(["ratio", "income"] as const).map((m) => (
              <label key={m} className={`cursor-pointer rounded-lg border p-3 text-sm ${method === m ? "border-brand bg-brand-soft" : "border-line hover:bg-paper"}`}>
                <span className="flex items-center gap-2 font-semibold">
                  <input type="radio" name="_method" checked={method === m} onChange={() => setMethod(m)} /> {METHOD_SHORT[m]}
                </span>
                <span className="block text-xs text-muted">
                  {m === "ratio"
                    ? "GTGT và TNCN = doanh thu × tỷ lệ % nhóm ngành (TNCN trên phần vượt ngưỡng). Chỉ cần sổ doanh thu."
                    : "TNCN = (doanh thu − chi phí) × thuế suất. Phải theo dõi chi phí, hàng tồn kho và tiền."}
                </span>
              </label>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-lg border border-line bg-paper p-3 text-sm">
        <div className="font-semibold">Phương pháp: {METHOD_SHORT[method]} · Tờ khai {FORM_FOR[method]}</div>
        <div className="mt-1 text-xs text-muted">Sổ kế toán cần lập ({ledgers.length}):</div>
        <ul className="mt-1 grid grid-cols-2 gap-x-4 gap-y-0.5">
          {ledgers.map((l) => <li key={l.code}>📒 <b>{l.code}</b> — {l.name}</li>)}
        </ul>
        <div className="mt-1 text-xs text-muted">S3a-HKD (thuế TTĐB, BVMT, tài nguyên) tự thêm khi khách có phát sinh, nhập ở tab Sổ sách.</div>
      </div>
    </div>
  );
}
