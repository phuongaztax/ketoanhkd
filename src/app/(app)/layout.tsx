import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { logout } from "@/app/actions/auth";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  return (
    <div className="min-h-screen">
      <header className="no-print border-b border-line bg-white">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-6 px-6">
          <Link href="/" className="flex items-center gap-2 font-semibold">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-brand text-sm font-bold text-white">S</span>
            Sổ HKD
          </Link>
          <nav className="flex items-center gap-1 text-sm">
            <Link className="rounded-md px-3 py-1.5 hover:bg-paper" href="/">Khách hàng</Link>
            <Link className="rounded-md px-3 py-1.5 hover:bg-paper" href="/so-ke-toan">Sổ kế toán</Link>
            {user.role === "admin" && (
              <>
                <Link className="rounded-md px-3 py-1.5 hover:bg-paper" href="/quan-tri/nhan-vien">Nhân viên</Link>
                <Link className="rounded-md px-3 py-1.5 hover:bg-paper" href="/quan-tri/tham-so">Tham số thuế</Link>
                <Link className="rounded-md px-3 py-1.5 hover:bg-paper" href="/quan-tri/quy-tac">Quy tắc sao kê</Link>
                <Link className="rounded-md px-3 py-1.5 hover:bg-paper" href="/quan-tri/email">Email nhắc</Link>
              </>
            )}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="text-muted">{user.name} · {user.role === "admin" ? "Quản trị" : "Nhân viên"}</span>
            <form action={logout}><button className="btn btn-sm">Đăng xuất</button></form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-6 py-6">{children}</main>
    </div>
  );
}
