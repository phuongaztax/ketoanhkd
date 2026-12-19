import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { listCustomers, listStaff } from "@/lib/customers-service";
import { STATUS_LABEL, STATUS_CLASS, METHOD_LABEL } from "@/lib/ui/format";
import { formatDateVN, todayVN, periodRange } from "@/lib/tax/periods";
import { currentFilingPeriod } from "@/lib/periods-service";

export default async function CustomersPage({ searchParams }: PageProps<"/">) {
  const user = await requireUser();
  const sp = await searchParams;
  const q = String(sp.q ?? "").trim().toLowerCase();
  const status = String(sp.status ?? "");
  const staff = String(sp.staff ?? "");
  const ky = String(sp.ky ?? "");
  const cur = currentFilingPeriod("quarter", todayVN());
  const cy = +cur.key.slice(0, 4), cq = +cur.key.slice(-1);
  const quarters = Array.from({ length: 6 }, (_, k) => { const i = cq - k; return i >= 1 ? periodRange("Q", cy, i) : periodRange("Q", cy - 1, i + 4); });
  const all = await listCustomers(user, todayVN(), ky || undefined);
  const rows = all.filter((r) =>
    (!q || r.name.toLowerCase().includes(q) || r.taxCode.includes(q) || r.code.toLowerCase().includes(q)) &&
    (!status || r.status === status) && (!staff || String(r.assignedUserId) === staff));
  const staffList = user.role === "admin" ? await listStaff() : [];
  const urgent = all.filter((r) => r.daysLeft <= 10 && r.status !== "da_xong").length;
  const notReceived = all.filter((r) => !r.received).length;

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="h1">Khách hàng</h1>
          <p className="text-sm text-muted">Hôm nay {formatDateVN(todayVN())} · {all.length} hộ kinh doanh</p>
        </div>
        {user.role === "admin" && <Link href="/khach-hang/moi" className="btn btn-primary">+ Thêm khách hàng</Link>}
      </div>

      <div className="grid grid-cols-3 gap-4">
        <Stat label="Đang theo dõi" value={all.length} />
        <Stat label="Sắp đến hạn (≤ 10 ngày), chưa xong" value={urgent} tone={urgent ? "warn" : undefined} />
        <Stat label={`Chưa nhận chứng từ ${all[0]?.quarterKey.replace(/(\d{4})-Q(\d)/, "Q$2/$1") ?? ""}`} value={notReceived} tone={notReceived ? "danger" : undefined} />
      </div>

      <form className="card flex flex-wrap items-end gap-3 p-3">
        <div className="min-w-64 flex-1"><label className="label">Tìm theo tên, MST, mã</label><input className="input" name="q" defaultValue={q} /></div>
        <div><label className="label">Kỳ</label>
          <select className="input" name="ky" defaultValue={ky}>
            <option value="">Kỳ đang làm</option>
            {quarters.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
          </select>
        </div>
        <div><label className="label">Trạng thái kỳ</label>
          <select className="input" name="status" defaultValue={status}>
            <option value="">Tất cả</option>
            {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        {user.role === "admin" && (
          <div><label className="label">Phụ trách</label>
            <select className="input" name="staff" defaultValue={staff}>
              <option value="">Tất cả</option>
              {staffList.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
        )}
        <button className="btn">Lọc</button>
      </form>

      <div className="card overflow-hidden">
        <table className="tbl">
          <thead><tr>
            <th>Khách hàng</th><th>MST</th><th>Phương pháp</th><th>Kỳ đang làm</th><th className="text-right">Hạn nộp</th><th className="text-right">Còn</th><th>Chứng từ quý</th><th>Trạng thái kỳ</th><th>Phụ trách</th>
          </tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-paper/60">
                <td><Link className="font-medium text-brand hover:underline" href={`/khach-hang/${r.id}`}>{r.name}</Link><div className="text-xs text-muted">{r.code}{!r.active && " · ngừng theo dõi"}</div></td>
                <td className="font-mono text-xs">{r.taxCode}</td>
                <td className="text-xs">{METHOD_LABEL[r.taxMethod]}</td>
                <td>{r.periodLabel}</td>
                <td className="num">{formatDateVN(r.deadline)}</td>
                <td className={`num ${r.daysLeft <= 10 ? "font-semibold text-danger" : ""}`}>{r.daysLeft} ngày</td>
                <td>{r.received ? <span className="badge bg-brand-soft text-brand">Đã nhận</span> : <span className="badge bg-danger-soft text-danger">Chưa nhận</span>}{!r.remindersEnabled && <div className="text-xs text-muted">tắt nhắc</div>}</td>
                <td><span className={`badge ${STATUS_CLASS[r.status]}`}>{STATUS_LABEL[r.status]}</span></td>
                <td className="text-sm">{r.assignedName ?? <span className="text-muted">—</span>}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={9} className="py-8 text-center text-muted">Không có khách hàng phù hợp.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: "warn" | "danger" }) {
  const color = tone === "danger" ? "text-danger" : tone === "warn" ? "text-warn" : "text-ink";
  return <div className="card p-4"><div className="text-xs text-muted">{label}</div><div className={`mt-1 text-2xl font-semibold ${color}`}>{value}</div></div>;
}
