import { NextResponse, type NextRequest } from "next/server";

/** Kiểm tra lạc quan: chưa có cookie phiên → về trang đăng nhập. Phân quyền thật nằm ở server. */
export function proxy(req: NextRequest) {
  const has = req.cookies.has("khkd_session");
  if (!has) return NextResponse.redirect(new URL("/login", req.url));
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!login|quen-mat-khau|dat-lai-mat-khau|api/cron|_next|favicon.ico|logo-kthkd.png).*)"],
};
