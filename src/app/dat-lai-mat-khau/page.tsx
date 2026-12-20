import { AuthShell } from "@/components/brand/auth-shell";
import { ResetForm } from "./reset-form";

export default async function ResetPage({ searchParams }: PageProps<"/dat-lai-mat-khau">) {
  const t = (await searchParams).token;
  return (
    <AuthShell title="Đặt mật khẩu mới">
      {typeof t === "string" && t ? <ResetForm token={t} /> : <p className="text-sm text-danger">Liên kết không hợp lệ.</p>}
    </AuthShell>
  );
}
