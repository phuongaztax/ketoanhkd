import { ActionForm } from "@/components/action-form";
import { addOtherTaxAction, deleteOtherTaxAction } from "@/app/actions/other-tax";
import { computeS3a, OTHER_TAX_LABEL, type OtherTaxEntry } from "@/lib/tax/s3a";

type Row = OtherTaxEntry & { id: number };

export function OtherTaxPanel({ customerId, rows, defaultDate, locked }: { customerId: number; rows: Row[]; defaultDate: string; locked: boolean }) {
  return (
    <details className="card p-4" open={rows.length > 0}>
      <summary className="cursor-pointer text-sm font-semibold">Thuế khác phát sinh trong kỳ — sổ S3a-HKD ({rows.length})</summary>
      <p className="mt-2 text-xs text-muted">Chỉ dùng khi hộ có thuế TTĐB/XNK, bảo vệ môi trường, tài nguyên, sử dụng đất. Có dòng nào thì sổ S3a-HKD mới xuất hiện; các thuế này không cộng vào tờ khai 01/CNKD.</p>
      {rows.length > 0 && (
        <table className="tbl mt-3">
          <thead><tr><th>Ngày</th><th>Diễn giải</th><th>Loại</th><th className="text-right">Lượng</th><th className="text-right">Mức tuyệt đối</th><th className="text-right">Giá tính thuế</th><th className="text-right">Thuế suất</th><th className="text-right">Số thuế</th><th /></tr></thead>
          <tbody>{rows.map((r) => {
            const t = computeS3a([r]).rows[0];
            return (
              <tr key={r.id}>
                <td>{r.date.split("-").reverse().join("/")}</td><td>{r.description}</td><td className="text-xs">{OTHER_TAX_LABEL[r.kind]}</td>
                <td className="num">{r.qty.toLocaleString("vi-VN")}</td><td className="num">{r.absoluteRate.toLocaleString("vi-VN")}</td>
                <td className="num">{r.unitPrice.toLocaleString("vi-VN")}</td><td className="num">{(r.taxRate * 100).toLocaleString("vi-VN")}%</td>
                <td className="num font-semibold">{(t.c7 + t.c8 + t.c9 + t.c10).toLocaleString("vi-VN")}</td>
                <td>{!locked && <ActionForm action={deleteOtherTaxAction} confirm="Xóa dòng này?"><input type="hidden" name="customerId" value={customerId} /><input type="hidden" name="id" value={r.id} /><button className="btn btn-sm btn-danger">Xóa</button></ActionForm>}</td>
              </tr>
            );
          })}</tbody>
        </table>
      )}
      {!locked && (
        <ActionForm action={addOtherTaxAction} className="mt-3 grid grid-cols-[8.5rem_1fr_11rem_6rem_7rem_7rem_5rem_auto] items-end gap-2 text-sm">
          <input type="hidden" name="customerId" value={customerId} />
          <div><label className="label">Ngày</label><input className="input py-1" type="date" name="date" defaultValue={defaultDate} required /></div>
          <div><label className="label">Diễn giải</label><input className="input py-1" name="description" required /></div>
          <div><label className="label">Loại thuế</label><select className="input py-1" name="kind">{Object.entries(OTHER_TAX_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          <div><label className="label">Lượng</label><input className="input py-1" name="qty" required /></div>
          <div><label className="label">Mức tuyệt đối</label><input className="input py-1" name="absoluteRate" placeholder="đ/đơn vị" /></div>
          <div><label className="label">Giá tính thuế</label><input className="input py-1" name="unitPrice" placeholder="đ/đơn vị" /></div>
          <div><label className="label">Thuế suất %</label><input className="input py-1" name="taxRate" /></div>
          <button className="btn btn-sm btn-primary">Thêm</button>
        </ActionForm>
      )}
    </details>
  );
}
