/**
 * Runtime mode and the outbound-actions switch.
 *
 * Added for the AWS move (staging and recovery). Every place the app does
 * something outside itself that a homeowner, rep, vendor or bank would notice
 * (email, Resend audiences, HubSpot writes, the lead webhook, Jobber, Plaid,
 * paid skip tracing, and every scheduled job) checks outboundAllowed() first.
 *
 *   APP_MODE           production | staging   (unset = production, today's Render behavior)
 *   OUTBOUND_ACTIONS   enabled | disabled     (unset = enabled, unless APP_MODE=staging)
 *
 * Rules, enforced on the server:
 *   - APP_MODE=staging never sends anything, whatever OUTBOUND_ACTIONS says.
 *   - A new production host starts with OUTBOUND_ACTIONS=disabled and is
 *     switched to enabled only as a cutover step, after the data checks.
 *   - Read-only lookups (weather data, geocoding, Google Solar, Coach's AI
 *     replies) are not business actions and stay on.
 *
 * Suppressed actions are logged as one JSON line with no personal data
 * (recipient domain only), so a test run shows what would have gone out.
 */

export type AppMode = "production" | "staging";

export function appMode(): AppMode {
  return (process.env.APP_MODE || "").trim().toLowerCase() === "staging" ? "staging" : "production";
}

export function outboundAllowed(): boolean {
  if (appMode() === "staging") return false;
  const v = (process.env.OUTBOUND_ACTIONS || "").trim().toLowerCase();
  if (v === "disabled" || v === "off" || v === "false" || v === "0") return false;
  return true;
}

/** Log a suppressed action. `to` is reduced to its domain; never pass message bodies. */
export function noteSuppressed(what: string, to?: string | string[]) {
  const domains = (Array.isArray(to) ? to : to ? [to] : [])
    .map((x) => String(x).split("@")[1] || "")
    .filter(Boolean);
  console.log(JSON.stringify({ outbound: "suppressed", mode: appMode(), what, to_domains: domains }));
}

/** The response every scheduled-job route returns while outbound actions are off. */
export function scheduledJobsOff() {
  return new Response(
    JSON.stringify({ ok: false, disabled: true, error: "Scheduled jobs are off on this host (OUTBOUND_ACTIONS disabled or APP_MODE=staging)." }),
    { status: 503, headers: { "Content-Type": "application/json" } },
  );
}
