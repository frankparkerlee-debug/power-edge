import { appMode } from "@/lib/runtimeMode";

/**
 * Liveness for the load balancer: 200 whenever this process can answer.
 *
 * Deliberately does not touch the database. If Supabase has a bad minute, the
 * site can still serve most pages, and the load balancer should not respond by
 * restarting healthy tasks. Database readiness lives at /api/healthz, which
 * monitoring and the cutover checklist watch.
 */
export const dynamic = "force-dynamic";

export function GET() {
  return new Response(
    JSON.stringify({ ok: true, platform: process.env.PLATFORM || (process.env.RENDER ? "render" : "unknown"), mode: appMode() }),
    { status: 200, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } },
  );
}
