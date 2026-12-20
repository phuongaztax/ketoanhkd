import Link from "next/link";
import { eq, inArray } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { listCustomers } from "@/lib/customers-service";
import { currentFilingPeriod } from "@/lib/periods-service";
import { todayVN, periodRange, formatDateVN } from "@/lib/tax/periods";
import { LockTable, type LockRow } from "./lock-table";

/** Khóa sổ hàng loạt: mọi khách, kỳ đang chọn; khóa ("Đã xong") hoặc mở lại có lý do. */
export default async function PeriodLockPage({ searchParams }: PageProps<"/quan-tri/khoa-so">) {
  const admin = await requireAdmin();
  const sp = await searchParams;
  const ky = String(sp.ky ?? "");
  const show = String(sp.show ?? "");
  const today = todayVN();
  const cur = currentFilingPeriod("quarter", today);
  const cy = +cur.key.slice(0, 4), cq = +cur.key.slice(-1);
  const quarters = Array.from({ length: 8 }, (_, k) => { const i = cq - k; return i >= 1 ? periodRange("Q", cy, i) : periodRange("Q", cy - 1, i + 4); });

  const all = (await listCustomers(admin, today, ky || undefined)).filter((r) => r.active);
  const db = await getDb();
  const stored = all.length
    ? await db.select({ p: s.periods, u: s.users }).from(s.periods).leftJoin(s.users, eq(s.users.id, s.periods.statusChangedBy))
      .where(inArray(s.periods.customerId, all.map((r) => r.id)))
    : [];
  const rows: LockRow[] = all.map((r) => {
    const st = stored.find((x) => x.p.customerId === r.id && x.p.key === r.periodKey);
    return {
      customerId: r.id, code: r.code, name: r.name, taxCode: r.taxCode, assignedName: r.assignedName,
      periodKey: r.periodKey, periodLabel: r.periodLabel, deadline: formatDateVN(r.deadline), status: r.status,
      changedBy: st?.u?.name ?? null,
      changedAt: st?.p.statusChangedAt ? st.p.statusChangedAt.toLocaleString("vi-VN") : null,
    };
  }).filter((r) => (show === "locked" ? r.status === "da_xong" : show === "open" ? r.status !== "da_xong" : true));
  const lockedCount = rows.filter((r) => r.status === "da_xong").length;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="h1">Khóa sổ</h1>
        <p className="text-sm text-muted">
          Kỳ đã khóa không sửa được chứng từ, sao kê, doanh thu tiền mặt và thông số thuế. Mở lại phải ghi lý do, được lưu vào lịch sử của kỳ.
        </p>
      </div>

      <form className="card flex flex-wrap items-end gap-3 p-3">
        <div><label className="label" htmlFor="ky">Kỳ</label>
          <select id="ky" className="input" name="ky" defaultValue={ky}>
            <option value="">Kỳ đang làm</option>
            {quarters.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
          </select>
        </div>
        <div><label className="label" htmlFor="show">Hiển thị</label>
          <select id="show" className="input" name="show" defaultValue={show}>
            <option value="">Tất cả</option>
            <option value="open">Chưa khóa</option>
            <option value="locked">Đã khóa</option>
          </select>
        </div>
        <button className="btn">Xem</button>
        <p className="ml-auto text-sm text-muted">
          Đã khóa <b className="text-ink">{lockedCount}</b> / {rows.length} kỳ
          {ky && <> · khách khai tháng/năm hiện kỳ chứa ngày cuối {quarters.find((q) => q.key === ky)?.label ?? ky}</>}
        </p>
      </form>

      {rows.length ? <LockTable rows={rows} /> : (
        <div className="card p-8 text-center text-sm text-muted">
          Không có kỳ nào khớp bộ lọc. <Link href="/quan-tri/khoa-so" className="text-brand hover:underline">Xem tất cả</Link>
        </div>
      )}
    </div>
  );
}
