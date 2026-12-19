import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-lg bg-brand text-lg font-bold text-white">S</div>
          <h1 className="h1">Sổ HKD</h1>
          <p className="mt-1 text-sm text-muted">Sổ sách & khai thuế hộ kinh doanh — dùng nội bộ</p>
        </div>
        <div className="card p-6"><LoginForm /></div>
      </div>
    </main>
  );
}
