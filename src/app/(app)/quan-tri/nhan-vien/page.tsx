import { asc, sql } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { ActionForm } from "@/components/action-form";
import { addStaffAction, updateStaffAction, toggleStaffAction, resetPasswordAction } from "@/app/actions/admin";

export default async function StaffPage() {
  const me = await requireAdmin();
  const db = await getDb();
  const users = await db.select({ u: s.users, n: sql<number>`(select count(*) from ${s.customers} where ${s.customers.assignedUserId} = ${s.users.id} and ${s.customers.active})`.mapWith(Number) })
    .from(s.users).orderBy(asc(s.users.id));
  return (
    <div className="space-y-5">
      <h1 className="h1">Nhân viên</h1>
      <section className="card overflow-hidden">
        <table className="tbl">
          <thead><tr><th>Họ tên · Điện thoại · Vai trò</th><th>Email đăng nhập</th><th className="text-right">Khách phụ trách</th><th>Trạng thái</th><th>Đặt lại mật khẩu</th></tr></thead>
          <tbody>
            {users.map(({ u, n }) => (
              <tr key={u.id} className={u.active ? "" : "opacity-60"}>
                <td>
                  <ActionForm action={updateStaffAction} className="flex items-center gap-1">
                    <input type="hidden" name="userId" value={u.id} />
                    <input className="input w-44 py-1" name="name" defaultValue={u.name} aria-label="Họ tên" />
                    <input className="input w-28 py-1" name="phone" defaultValue={u.phone ?? ""} placeholder="SĐT" aria-label="Điện thoại" />
                    <select className="input w-auto py-1" name="role" defaultValue={u.role} aria-label="Vai trò"><option value="staff">Nhân viên</option><option value="admin">Quản trị</option></select>
                    <button className="btn btn-sm">Lưu</button>
                  </ActionForm>
                </td>
                <td className="font-mono text-xs">{u.email}</td>
                <td className="num">{n}</td>
                <td>
                  {u.id === me.id ? <span className="text-xs text-muted">(bạn)</span> : (
                    <ActionForm action={toggleStaffAction} confirm={u.active ? `Khóa tài khoản ${u.name}? Người này sẽ bị đăng xuất ngay.` : undefined}>
                      <input type="hidden" name="userId" value={u.id} />
                      <input type="hidden" name="active" value={u.active ? "0" : "1"} />
                      <button className={`btn btn-sm ${u.active ? "btn-danger" : ""}`}>{u.active ? "Khóa" : "Mở khóa"}</button>
                    </ActionForm>
                  )}
                </td>
                <td>
                  <ActionForm action={resetPasswordAction} className="flex gap-1">
                    <input type="hidden" name="userId" value={u.id} />
                    <input className="input w-36 py-1" type="text" name="password" placeholder="Mật khẩu mới" minLength={8} required autoComplete="off" />
                    <button className="btn btn-sm">Đặt</button>
                  </ActionForm>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="card max-w-3xl p-5">
        <h2 className="h2 mb-3">Thêm nhân viên</h2>
        <ActionForm action={addStaffAction} className="grid grid-cols-2 gap-3">
          <div><label className="label">Họ tên</label><input className="input" name="name" required /></div>
          <div><label className="label">Email đăng nhập</label><input className="input" type="email" name="email" required /></div>
          <div><label className="label">Số điện thoại (hiện trong email nhắc khách)</label><input className="input" name="phone" /></div>
          <div><label className="label">Vai trò</label><select className="input" name="role"><option value="staff">Nhân viên</option><option value="admin">Quản trị</option></select></div>
          <div><label className="label">Mật khẩu ban đầu (≥ 8 ký tự)</label><input className="input" name="password" minLength={8} required autoComplete="off" /></div>
          <div className="flex items-end"><button className="btn btn-primary">Thêm</button></div>
        </ActionForm>
      </section>
    </div>
  );
}
