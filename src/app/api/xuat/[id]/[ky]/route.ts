import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { canAccessCustomer } from "@/lib/access";
import { getLedgers } from "@/lib/ledger-service";
import { buildLedgerWorkbook } from "@/lib/export/excel";

export async function GET(_req: Request, ctx: RouteContext<"/api/xuat/[id]/[ky]">) {
  const { id, ky } = await ctx.params;
  const user = await getSessionUser();
  if (!user) return new NextResponse("Chưa đăng nhập", { status: 401 });
  const cid = Number(id);
  if (!(await canAccessCustomer(user, cid))) return new NextResponse("Không có quyền", { status: 404 });
  let bundle;
  try { bundle = await getLedgers(cid, ky); } catch { return new NextResponse("Kỳ không hợp lệ", { status: 400 }); }
  const buf = await buildLedgerWorkbook(bundle).xlsx.writeBuffer();
  const name = `So-to-khai_${bundle.customer.code}_${ky}.xlsx`;
  return new NextResponse(buf as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${name}"`,
    },
  });
}
