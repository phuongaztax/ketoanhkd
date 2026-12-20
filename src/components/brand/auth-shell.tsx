import { BrandLogo } from "./logo";

/** Khung chung cho các trang đăng nhập / quên / đặt lại mật khẩu. */
export function AuthShell({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <main className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden overflow-hidden bg-brand text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full border-[28px] border-white/5" />
        <div aria-hidden className="pointer-events-none absolute -bottom-32 -left-16 h-96 w-96 rounded-full border-[36px] border-white/5" />
        <div className="relative w-fit rounded-2xl bg-white px-8 py-6 shadow-xl shadow-black/20">
          <BrandLogo size="lg" />
        </div>
        <div className="relative max-w-md">
          <p className="text-3xl font-bold leading-snug">Sổ sách và tờ khai thuế cho hộ kinh doanh, gọn trong một chỗ.</p>
          <div className="mt-5 flex items-center gap-3">
            <span className="h-1.5 w-12 rounded-full bg-accent" />
            <span className="text-sm text-white/75">Hóa đơn, sao kê, doanh thu tiền mặt, sổ S1a–S3a</span>
          </div>
        </div>
        <p className="relative text-xs text-white/60">ketoan.net.vn</p>
      </section>
      <section className="flex items-center justify-center bg-white p-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex justify-center lg:hidden"><BrandLogo size="lg" /></div>
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </div>
      </section>
    </main>
  );
}
