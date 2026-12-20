import Link from "next/link";
import { AuthShell } from "@/components/brand/auth-shell";
import { LoginForm } from "./login-form";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const reset = (await searchParams).reset;
  return (
    <AuthShell title="Đăng nhập" subtitle="Dùng tài khoản nội bộ được quản trị viên cấp.">
      {reset && <p className="mb-4 rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand">Đã đổi mật khẩu. Đăng nhập bằng mật khẩu mới.</p>}
      <LoginForm />
      <Link href="/quen-mat-khau" className="mt-4 inline-block text-sm text-muted hover:text-brand">Quên mật khẩu?</Link>
    </AuthShell>
  );
}
