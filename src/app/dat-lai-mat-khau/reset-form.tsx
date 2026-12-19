"use client";
import { useActionState } from "react";
import { resetPasswordForm } from "@/app/actions/auth";

export function ResetForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetPasswordForm, undefined);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <div><label className="label" htmlFor="password">Mật khẩu mới (≥ 8 ký tự)</label><input className="input" id="password" name="password" type="password" minLength={8} required /></div>
      <div><label className="label" htmlFor="confirm">Nhập lại</label><input className="input" id="confirm" name="confirm" type="password" minLength={8} required /></div>
      {state?.error && <p className="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">{state.error}</p>}
      <button className="btn btn-primary w-full" disabled={pending}>Lưu mật khẩu</button>
    </form>
  );
}
