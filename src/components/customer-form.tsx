import { ActionForm, type ActionResult } from "@/components/action-form";
import type { schema } from "@/db";
import type { TaxParams } from "@/lib/tax/types";
import { FREQ_LABEL } from "@/lib/ui/format";
import { householdGroups } from "@/lib/tax/household";
import { TaxChoice } from "@/components/tax-choice";

type Customer = typeof schema.customers.$inferSelect;

/** Ô nhập có nhãn; khai báo ngoài component để không bị tạo lại (và mất dữ liệu đang gõ) mỗi lần render. */
function F({ label, children, span }: { label: string; children: React.ReactNode; span?: boolean }) {
  return <div className={span ? "col-span-2" : ""}><label className="label">{label}</label>{children}</div>;
}

export function CustomerForm({ action, customer, staff, isAdmin, params }: {
  action: (p: ActionResult, f: FormData) => Promise<ActionResult>;
  customer?: Customer; staff: { id: number; name: string }[]; isAdmin: boolean; params: TaxParams;
}) {
  const c = customer;
  return (
    <ActionForm action={action} className="space-y-6">
      {c && <input type="hidden" name="id" value={c.id} />}
      <section className="card p-5">
        <h2 className="h2 mb-4">Thông tin hộ kinh doanh</h2>
        <div className="grid grid-cols-4 gap-4">
          <F label="Mã khách *">{c ? <input className="input bg-paper" value={c.code} disabled /> : <input className="input" name="code" required placeholder="KH04" />}</F>
          <F label="Tên hộ kinh doanh *" span><input className="input" name="name" defaultValue={c?.name} required /></F>
          <F label="Mã số thuế *"><input className="input font-mono" name="taxCode" defaultValue={c?.taxCode} required /></F>
          <F label="Chủ hộ"><input className="input" name="ownerName" defaultValue={c?.ownerName ?? ""} /></F>
          <F label="Điện thoại"><input className="input" name="phone" defaultValue={c?.phone ?? ""} /></F>
          <F label="Email nhận nhắc (nhiều email cách nhau dấu phẩy)" span><input className="input" name="emails" defaultValue={c?.emails.join(", ")} /></F>
          <F label="Địa chỉ" span><input className="input" name="address" defaultValue={c?.address ?? ""} /></F>
          <F label="Địa điểm kinh doanh" span><input className="input" name="businessLocation" defaultValue={c?.businessLocation ?? ""} /></F>
        </div>
      </section>

      <section className="card p-5">
        <h2 className="h2 mb-1">Nhóm hộ, phương pháp thuế và sổ kế toán</h2>
        <p className="mb-4 text-xs text-muted">Chọn nhóm theo doanh thu năm; phần mềm tự xác định phương pháp thuế và bộ sổ cần lập theo TT 152/2025.</p>
        <TaxChoice groups={householdGroups(params)} initialGroup={c?.revenueGroup ?? 2} initialMethod={c?.taxMethod ?? "ratio"} />
        <div className="mt-4 grid grid-cols-4 gap-4">
          <F label="Kỳ khai">
            <select className="input" name="filingFrequency" defaultValue={c?.filingFrequency ?? "quarter"}>
              {Object.entries(FREQ_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </F>
          <F label="Doanh thu năm dự kiến (tham khảo)" span><input className="input num" name="expectedAnnualRevenue" defaultValue={c?.expectedAnnualRevenue ?? 0} /></F>
          <div className="col-span-4">
            <label className="label">Nhóm ngành nghề * (nhóm đầu tiên được chọn là nhóm mặc định)</label>
            <div className="grid grid-cols-2 gap-2">
              {params.groups.map((g) => (
                <label key={g.code} className="flex items-start gap-2 rounded-md border border-line p-2 text-sm">
                  <input type="checkbox" name="industryGroups" value={g.code} defaultChecked={c?.industryGroups.includes(g.code)} className="mt-0.5" />
                  <span><b>{g.code}</b> {g.name}<span className="block text-xs text-muted">GTGT {(g.vatRate * 100).toFixed(1)}% · TNCN {(g.pitRate * 100).toFixed(1)}%</span></span>
                </label>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="card p-5">
        <h2 className="h2 mb-1">Số dư đầu (khi bắt đầu dùng phần mềm)</h2>
        <p className="mb-4 text-xs text-muted">Số dư tiền mặt, doanh thu từ đầu năm theo nhóm ngành — tính đến hết ngày chốt. Số dư ngân hàng và hàng tồn nhập ở phần tài khoản/mặt hàng bên dưới.</p>
        <div className="grid grid-cols-4 gap-4">
          <F label="Ngày chốt số dư"><input className="input" type="date" name="openingDate" defaultValue={c?.openingDate ?? "2025-12-31"} /></F>
          <F label="Tiền mặt tại ngày chốt"><input className="input num" name="openingCash" defaultValue={c?.openingCash ?? 0} /></F>
          {params.groups.map((g) => (
            <F key={g.code} label={`Doanh thu đầu năm — ${g.code}`}><input className="input num" name={`opening_${g.code}`} defaultValue={c?.openingRevenueByGroup[g.code] ?? 0} /></F>
          ))}
        </div>
      </section>

      <section className="card p-5">
        <h2 className="h2 mb-4">Quản lý</h2>
        <div className="grid grid-cols-4 gap-4">
          {isAdmin ? (
            <F label="Nhân viên phụ trách">
              <select className="input" name="assignedUserId" defaultValue={c?.assignedUserId ?? ""}>
                <option value="">— Chưa giao —</option>
                {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </F>
          ) : null}
          {isAdmin && <label className="flex items-center gap-2 pt-6 text-sm"><input type="checkbox" name="remindersEnabled" defaultChecked={c?.remindersEnabled ?? true} /> Bật email nhắc gửi chứng từ</label>}
          <label className="flex items-center gap-2 pt-6 text-sm"><input type="checkbox" name="active" defaultChecked={c?.active ?? true} /> Đang theo dõi</label>
          <F label="Ghi chú" span><input className="input" name="notes" defaultValue={c?.notes ?? ""} /></F>
        </div>
      </section>
      <div className="flex justify-end"><button className="btn btn-primary">{c ? "Lưu thay đổi" : "Tạo khách hàng"}</button></div>
    </ActionForm>
  );
}
