import { appMode, outboundAllowed } from "@/lib/runtimeMode";

/**
 * Readiness for the load balancer and for humans.
 *
 * 200 only when the app can read its database (one row from a tiny settings
 * table through the same REST API every page uses). It writes nothing, sends
 * nothing and returns no secrets: just the mode, whether outbound actions are
 * on, and how long the database read took.
 *
 *   GET /api/healthz  ->  { ok, platform, mode, outbound, db: "ok" | "error", ms }
 *
 * `platform` says which host answered (Render sets RENDER=true; the AWS task
 * sets PLATFORM=aws-ecs), so a cutover can be watched from outside.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  const started = Date.now();
  let db: "ok" | "error" = "error";
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && key) {
    try {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 4000);
      const res = await fetch(`${url}/rest/v1/scoreboard_settings?select=id&limit=1`, {
        headers: { apikey: key, Authorization: `Bearer ${key}` },
        cache: "no-store",
        signal: ctl.signal,
      });
      clearTimeout(t);
      if (res.ok) db = "ok";
    } catch {
      db = "error";
    }
  }
  const body = {
    ok: db === "ok",
    platform: process.env.PLATFORM || (process.env.RENDER ? "render" : "unknown"),
    mode: appMode(),
    outbound: outboundAllowed() ? "enabled" : "disabled",
    db,
    ms: Date.now() - started,
  };
  return new Response(JSON.stringify(body), {
    status: body.ok ? 200 : 503,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
