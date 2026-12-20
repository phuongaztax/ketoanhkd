import { asc } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { staffUsage } from "@/lib/admin-service";
import { ActionForm } from "@/components/action-form";
import {
  addStaffAction, updateStaffAction, toggleStaffAction, resetPasswordAction, deleteStaffAction, transferCustomersAction,
} from "@/app/actions/admin";

export default async function StaffPage() {
  const me = await requireAdmin();
  const db = await getDb();
  const users = await db.select().from(s.users).orderBy(asc(s.users.id));
  const rows = await Promise.all(users.map(async (u) => ({ u, usage: await staffUsage(u.id) })));
  const activeUsers = users.filter((u) => u.active);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="h1">Nhân viên</h1>
        <p className="text-sm text-muted">
          Chỉ xóa được tài khoản chưa có dữ liệu. Người đã làm việc thì dùng &ldquo;Khóa&rdquo; để giữ dấu vết ai đã làm gì.
        </p>
      </div>

      <section className="card overflow-x-auto">
        <table className="tbl">
          <thead>
            <tr>
              <th>Họ tên, điện thoại, vai trò · email đăng nhập</th>
              <th>Khách phụ trách</th>
              <th>Đặt lại mật khẩu</th>
              <th className="text-right">Tài khoản</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ u, usage }) => {
              const isMe = u.id === me.id;
              const targets = activeUsers.filter((x) => x.id !== u.id);
              return (
                <tr key={u.id} className={u.active ? "" : "bg-paper/60 text-muted"}>
                  <td>
                    <ActionForm action={updateStaffAction} className="flex items-center gap-1">
                      <input type="hidden" name="userId" value={u.id} />
                      <input className="input w-44 py-1" name="name" defaultValue={u.name} aria-label="Họ tên" />
                      <input className="input w-28 py-1" name="phone" defaultValue={u.phone ?? ""} placeholder="SĐT" aria-label="Điện thoại" />
                      <select className="input w-auto py-1" name="role" defaultValue={u.role} aria-label="Vai trò">
                        <option value="staff">Nhân viên</option>
                        <option value="admin">Quản trị</option>
                      </select>
                      <button className="btn btn-sm">Lưu</button>
                    </ActionForm>
                    <div className="mt-1 flex items-center gap-2">
                      <span className="font-mono text-xs text-muted">{u.email}</span>
                      {!u.active && <span className="badge bg-danger-soft text-danger">Đã khóa</span>}
                    </div>
                  </td>
                  <td>
                    <div className="mb-1 text-sm"><b className="text-ink">{usage.customers}</b> khách</div>
                    {usage.customers > 0 && (
                      <ActionForm action={transferCustomersAction} className="flex items-center gap-1"
                        confirm={`Chuyển toàn bộ ${usage.customers} khách của ${u.name} sang người được chọn?`}>
                        <input type="hidden" name="userId" value={u.id} />
                        <select className="input w-40 py-1" name="toUserId" aria-label="Chuyển khách sang" defaultValue={targets[0]?.id ?? ""}>
                          {targets.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                          <option value="">Bỏ giao (chưa ai phụ trách)</option>
                        </select>
                        <button className="btn btn-sm">Chuyển</button>
                      </ActionForm>
                    )}
                  </td>
                  <td>
                    <ActionForm action={resetPasswordAction} className="flex gap-1">
                      <input type="hidden" name="userId" value={u.id} />
                      <input className="input w-32 py-1" type="text" name="password" placeholder="Mật khẩu mới" minLength={8} required autoComplete="off" aria-label="Mật khẩu mới" />
                      <button className="btn btn-sm">Đặt</button>
                    </ActionForm>
                  </td>
                  <td>
                    {isMe ? <span className="block text-right text-xs text-muted">Tài khoản của bạn</span> : (
                      <div className="flex justify-end gap-1">
                        <ActionForm action={toggleStaffAction} confirm={u.active ? `Khóa tài khoản ${u.name}? Người này sẽ bị đăng xuất ngay.` : undefined}>
                          <input type="hidden" name="userId" value={u.id} />
                          <input type="hidden" name="active" value={u.active ? "0" : "1"} />
                          <button className="btn btn-sm">{u.active ? "Khóa" : "Mở khóa"}</button>
                        </ActionForm>
                        {usage.total === 0 ? (
                          <ActionForm action={deleteStaffAction} confirm={`Xóa hẳn tài khoản ${u.name} (${u.email})? Không hoàn tác được.`}>
                            <input type="hidden" name="userId" value={u.id} />
                            <button className="btn btn-sm btn-danger">Xóa</button>
                          </ActionForm>
                        ) : (
                          <button type="button" className="btn btn-sm btn-danger" disabled
                            title={usage.customers ? "Chuyển hết khách sang người khác trước khi xóa" : "Đã có dữ liệu làm việc, chỉ khóa được"}>
                            Xóa
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section className="card max-w-3xl p-5">
        <h2 className="h2 mb-3">Thêm nhân viên</h2>
        <ActionForm action={addStaffAction} className="grid grid-cols-2 gap-3">
          <div><label className="label" htmlFor="ns-name">Họ tên</label><input id="ns-name" className="input" name="name" required /></div>
          <div><label className="label" htmlFor="ns-email">Email đăng nhập</label><input id="ns-email" className="input" type="email" name="email" required /></div>
          <div><label className="label" htmlFor="ns-phone">Số điện thoại (hiện trong email nhắc khách)</label><input id="ns-phone" className="input" name="phone" /></div>
          <div><label className="label" htmlFor="ns-role">Vai trò</label><select id="ns-role" className="input" name="role"><option value="staff">Nhân viên</option><option value="admin">Quản trị</option></select></div>
          <div><label className="label" htmlFor="ns-pass">Mật khẩu ban đầu (ít nhất 8 ký tự)</label><input id="ns-pass" className="input" name="password" minLength={8} required autoComplete="off" /></div>
          <div className="flex items-end"><button className="btn btn-primary">Thêm nhân viên</button></div>
        </ActionForm>
      </section>
    </div>
  );
}
