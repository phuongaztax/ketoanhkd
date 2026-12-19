import { NextResponse } from "next/server";
import { runReminders } from "@/lib/reminders/run";
import { todayVN } from "@/lib/tax/periods";

/** Gọi mỗi ngày khoảng 8:00 giờ VN (01:00 UTC) bởi bộ hẹn giờ, kèm header Authorization: Bearer $CRON_SECRET. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { planned: _p, ...result } = await runReminders(todayVN());
  return NextResponse.json(result);
}
