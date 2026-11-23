import { NextResponse } from "next/server";
import { syncCallRailCalls } from "@/lib/callrailCalls";
import { outboundAllowed, scheduledJobsOff } from "@/lib/runtimeMode";

export const dynamic = "force-dynamic";

/**
 * Pull new CallRail calls into the lead portal. Runs every 5 minutes
 * (Supabase pg_cron).
 *
 *   POST /api/cron/callrail-sync     header x-admin-token: <ADMIN_TOKEN>
 */
export async function POST(req: Request) {
  if (!outboundAllowed()) return scheduledJobsOff();
  const token = req.headers.get("x-admin-token");
  if (!process.env.ADMIN_TOKEN || token !== process.env.ADMIN_TOKEN) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const result = await syncCallRailCalls();
  return NextResponse.json(result, { status: result.ok ? 200 : 502 });
}
