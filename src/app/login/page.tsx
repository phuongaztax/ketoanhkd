import Link from "next/link";
import { LoginForm } from "./login-form";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const reset = (await searchParams).reset;
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-lg bg-brand text-lg font-bold text-white">S</div>
          <h1 className="h1">Sổ HKD</h1>
          <p className="mt-1 text-sm text-muted">Sổ sách & khai thuế hộ kinh doanh — dùng nội bộ</p>
        </div>
        {reset && <p className="mb-3 rounded-md bg-brand-soft px-3 py-2 text-sm text-brand">Đã đổi mật khẩu. Đăng nhập bằng mật khẩu mới.</p>}
        <div className="card p-6"><LoginForm /></div>
        <Link href="/quen-mat-khau" className="mt-3 block text-center text-sm text-muted hover:text-brand">Quên mật khẩu?</Link>
      </div>
    </main>
  );
}
