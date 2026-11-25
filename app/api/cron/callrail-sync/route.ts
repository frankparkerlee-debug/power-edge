import { NextResponse } from "next/server";
import { syncCallRailCalls } from "@/lib/callrailCalls";
import { syncCallRailTexts } from "@/lib/callrailTexts";
import { outboundAllowed, scheduledJobsOff } from "@/lib/runtimeMode";

export const dynamic = "force-dynamic";

/**
 * Pull new CallRail calls and incoming texts into the lead portal. Runs every
 * 5 minutes (Supabase pg_cron). Texts run even if the call pull fails, so a
 * STOP is never held up by an unrelated error.
 *
 *   POST /api/cron/callrail-sync     header x-admin-token: <ADMIN_TOKEN>
 */
export async function POST(req: Request) {
  if (!outboundAllowed()) return scheduledJobsOff();
  const token = req.headers.get("x-admin-token");
  if (!process.env.ADMIN_TOKEN || token !== process.env.ADMIN_TOKEN) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const calls = await syncCallRailCalls();
  const texts = await syncCallRailTexts();
  const ok = calls.ok && texts.ok;
  return NextResponse.json({ ...calls, ok, texts }, { status: ok ? 200 : 502 });
}
