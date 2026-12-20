import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { logout } from "@/app/actions/auth";
import { BrandLogo } from "@/components/brand/logo";
import { MainNav } from "@/components/brand/main-nav";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  const initial = user.name.trim().split(/\s+/).pop()?.[0]?.toUpperCase() ?? "?";
  return (
    <div className="min-h-screen">
      <header className="no-print">
        <div className="bg-white">
          <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-6">
            <Link href="/" aria-label="Trang chủ KT HKD" className="rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent">
              <BrandLogo />
            </Link>
            <div className="ml-auto flex items-center gap-3 text-sm">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-soft font-semibold text-brand">{initial}</span>
              <span className="hidden leading-tight md:block">
                <span className="block font-medium">{user.name}</span>
                <span className="block text-xs text-muted">{user.role === "admin" ? "Quản trị" : "Nhân viên"}</span>
              </span>
              <form action={logout}><button className="btn btn-sm">Đăng xuất</button></form>
            </div>
          </div>
        </div>
        <div className="bg-brand shadow-[inset_0_-1px_0_rgb(0_0_0/0.15)]">
          <div className="mx-auto flex h-12 max-w-7xl items-stretch px-6">
            <MainNav isAdmin={user.role === "admin"} />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-6 py-6">{children}</main>
    </div>
  );
}
