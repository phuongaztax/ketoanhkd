"use client";
import { useActionState, type ReactNode } from "react";

export type ActionResult = { ok?: boolean; error?: string; message?: string } | undefined;

/** Form gọi server action trả về ActionResult; hiện thông báo lỗi/thành công. */
export function ActionForm({ action, children, className, confirm: confirmText }: {
  action: (prev: ActionResult, form: FormData) => Promise<ActionResult>;
  children: ReactNode; className?: string; confirm?: string;
}) {
  const [state, run, pending] = useActionState(action, undefined);
  return (
    <form
      action={run}
      className={className}
      onSubmit={(e) => { if (confirmText && !window.confirm(confirmText)) e.preventDefault(); }}
    >
      <fieldset disabled={pending} className="contents">{children}</fieldset>
      {state?.error && <p className="mt-2 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">{state.error}</p>}
      {state?.ok && state.message && <p className="mt-2 rounded-md bg-brand-soft px-3 py-2 text-sm text-brand">{state.message}</p>}
    </form>
  );
}
