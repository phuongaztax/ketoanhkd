"use client";
import Link from "next/link";
import { useActionState } from "react";
import { forgotPassword } from "@/app/actions/auth";
import { AuthShell } from "@/components/brand/auth-shell";

export default function ForgotPage() {
  const [state, action, pending] = useActionState(forgotPassword, undefined);
  return (
    <AuthShell title="Quên mật khẩu" subtitle="Nhập email đăng nhập, hệ thống gửi liên kết đặt lại mật khẩu (hiệu lực 1 giờ).">
        {state?.done ? (
          <p className="rounded-md bg-brand-soft px-3 py-2 text-sm text-brand">Nếu email có tài khoản đang hoạt động, liên kết đặt lại đã được gửi. Kiểm tra hộp thư (cả mục Spam).</p>
        ) : (
          <form action={action} className="space-y-4">
            <div><label className="label" htmlFor="email">Email</label><input className="input" id="email" name="email" type="email" required autoFocus /></div>
            {state?.error && <p className="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">{state.error}</p>}
            <button className="btn btn-primary w-full" disabled={pending}>{pending ? "Đang gửi…" : "Gửi liên kết"}</button>
          </form>
        )}
        <Link href="/login" className="mt-4 inline-block text-sm text-brand hover:underline">Quay lại đăng nhập</Link>
    </AuthShell>
  );
}
