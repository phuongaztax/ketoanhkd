import { ResetForm } from "./reset-form";

export default async function ResetPage({ searchParams }: PageProps<"/dat-lai-mat-khau">) {
  const t = (await searchParams).token;
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="card w-full max-w-sm p-6">
        <h1 className="h2 mb-4">Đặt mật khẩu mới</h1>
        {typeof t === "string" && t ? <ResetForm token={t} /> : <p className="text-sm text-danger">Liên kết không hợp lệ.</p>}
      </div>
    </main>
  );
}
