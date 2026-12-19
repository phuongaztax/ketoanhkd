import { desc } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { getTaxParams } from "@/lib/ledger-service";
import { ActionForm } from "@/components/action-form";
import { saveTaxParamsAction } from "@/app/actions/admin";
import { todayVN } from "@/lib/tax/periods";

const p = (r: number) => String(Math.round(r * 1000000) / 10000);

export default async function TaxParamsPage({ searchParams }: PageProps<"/quan-tri/tham-so">) {
  const db = await getDb();
  const sets = await db.select().from(s.taxParams).orderBy(desc(s.taxParams.effectiveFrom));
  const sp = await searchParams;
  const base = typeof sp.tu === "string" ? sets.find((x) => x.effectiveFrom === sp.tu)?.data ?? (await getTaxParams(todayVN())) : await getTaxParams("9999-12-31");
  const groups = [...base.groups, { code: "", name: "", vatRate: 0, pitRate: 0, vatReducible: false }];
  const bands = [...base.incomeBands, { from: 0, rate: 0, label: "" }];
  const costs = [...base.costCategories, { code: "", name: "" }];
  return (
    <div className="space-y-5">
      <h1 className="h1">Tham số thuế</h1>
      <p className="max-w-3xl text-sm text-muted">Mỗi bộ tham số có <b>ngày hiệu lực</b>. Sổ của một kỳ dùng bộ mới nhất có ngày hiệu lực ≤ ngày cuối kỳ, nên sửa quy định mới không làm thay đổi số liệu các kỳ cũ. Lưu với ngày hiệu lực đã có sẽ ghi đè bộ đó.</p>
      <section className="card overflow-hidden">
        <table className="tbl">
          <thead><tr><th>Hiệu lực từ</th><th>Ngưỡng không chịu thuế</th><th>Giảm GTGT</th><th>Ghi chú</th><th /></tr></thead>
          <tbody>
            {sets.map((x) => (
              <tr key={x.id}>
                <td className="font-mono">{x.effectiveFrom.split("-").reverse().join("/")}</td>
                <td className="num">{x.data.threshold.toLocaleString("vi-VN")}</td>
                <td>{x.data.vatReduction ? `${p(x.data.vatReduction.rate)}% đến ${x.data.vatReduction.until.split("-").reverse().join("/")}` : "Không"}</td>
                <td className="text-xs text-muted">{x.note}</td>
                <td><a className="btn btn-sm" href={`/quan-tri/tham-so?tu=${x.effectiveFrom}`}>Dùng làm mẫu</a></td>
              </tr>
            ))}
            {sets.length === 0 && <tr><td colSpan={5} className="text-muted">Đang dùng giá trị mặc định.</td></tr>}
          </tbody>
        </table>
      </section>

      <ActionForm action={saveTaxParamsAction} className="card space-y-5 p-5">
        <h2 className="h2">Lưu bộ tham số {typeof sp.tu === "string" ? `(dựa trên bộ từ ${sp.tu.split("-").reverse().join("/")})` : "(dựa trên bộ mới nhất)"}</h2>
        <div className="grid grid-cols-4 gap-3">
          <div><label className="label">Hiệu lực từ ngày</label><input className="input" type="date" name="effectiveFrom" required /></div>
          <div><label className="label">Ngưỡng doanh thu năm (đồng)</label><input className="input font-mono" name="threshold" defaultValue={base.threshold.toLocaleString("vi-VN")} /></div>
          <div className="col-span-2"><label className="label">Ghi chú (văn bản căn cứ)</label><input className="input" name="note" placeholder="VD: Thông tư … / Nghị định …" /></div>
        </div>
        <fieldset className="rounded-md border border-line p-3">
          <legend className="px-1 text-sm font-semibold">Giảm thuế GTGT</legend>
          <div className="flex items-center gap-4 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" name="red_on" defaultChecked={!!base.vatReduction} /> Đang áp dụng</label>
            <label className="flex items-center gap-2">Giảm <input className="input w-20 py-1" name="red_rate" defaultValue={p(base.vatReduction?.rate ?? 0.2)} /> % mức tỷ lệ</label>
            <label className="flex items-center gap-2">đến hết ngày <input className="input w-auto py-1" type="date" name="red_until" defaultValue={base.vatReduction?.until ?? ""} /></label>
          </div>
        </fieldset>
        <div>
          <h3 className="mb-2 text-sm font-semibold">Nhóm ngành nghề (tỷ lệ % trên doanh thu)</h3>
          <table className="tbl">
            <thead><tr><th>Mã</th><th>Tên nhóm</th><th>GTGT %</th><th>TNCN %</th><th>Được giảm GTGT</th></tr></thead>
            <tbody>{groups.map((g, i) => (
              <tr key={i}>
                <td><input className="input w-16 py-1" name={`g_code_${i}`} defaultValue={g.code} /></td>
                <td><input className="input py-1" name={`g_name_${i}`} defaultValue={g.name} /></td>
                <td><input className="input w-20 py-1" name={`g_vat_${i}`} defaultValue={g.code ? p(g.vatRate) : ""} /></td>
                <td><input className="input w-20 py-1" name={`g_pit_${i}`} defaultValue={g.code ? p(g.pitRate) : ""} /></td>
                <td className="text-center"><input type="checkbox" name={`g_red_${i}`} defaultChecked={g.vatReducible} /></td>
              </tr>
            ))}</tbody>
          </table>
          <p className="mt-1 text-xs text-muted">Dòng cuối để trống: điền để thêm nhóm; xóa mã để bỏ nhóm.</p>
        </div>
        <div className="grid grid-cols-2 gap-5">
          <div>
            <h3 className="mb-2 text-sm font-semibold">Bậc thuế TNCN theo phương pháp thu nhập (theo doanh thu năm)</h3>
            <table className="tbl">
              <thead><tr><th>Doanh thu từ (đồng)</th><th>Thuế suất %</th><th>Diễn giải</th></tr></thead>
              <tbody>{bands.map((b, i) => (
                <tr key={i}>
                  <td><input className="input py-1 font-mono" name={`b_from_${i}`} defaultValue={b.label ? b.from.toLocaleString("vi-VN") : ""} /></td>
                  <td><input className="input w-20 py-1" name={`b_rate_${i}`} defaultValue={b.label ? p(b.rate) : ""} /></td>
                  <td><input className="input py-1" name={`b_label_${i}`} defaultValue={b.label} /></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <div>
            <h3 className="mb-2 text-sm font-semibold">Khoản mục chi phí (sổ S2c)</h3>
            <table className="tbl">
              <thead><tr><th>Mã</th><th>Tên khoản mục</th></tr></thead>
              <tbody>{costs.map((c, i) => (
                <tr key={i}>
                  <td><input className="input w-14 py-1" name={`c_code_${i}`} defaultValue={c.code} /></td>
                  <td><input className="input py-1" name={`c_name_${i}`} defaultValue={c.name} /></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </div>
        <button className="btn btn-primary">Lưu bộ tham số</button>
      </ActionForm>
    </div>
  );
}
