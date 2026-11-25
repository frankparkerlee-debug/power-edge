import { noteSuppressed, outboundAllowed } from "@/lib/runtimeMode";
import { TEXT_MAX } from "@/lib/stormText";

/**
 * Sends one text through CallRail, from the tracking number the business has
 * registered for texting. Replies come back to that same number in CallRail,
 * and the text sync (lib/callrailTexts.ts) files them as leads and honors STOP.
 *
 * Read before widening use: CallRail's API terms allow this endpoint for
 * person-to-person messages and prohibit automated or bulk messaging. Parker
 * chose (2026-11-23) to send storm alerts through it to the opted-in list,
 * capped at about 500 sign-ups. Keep volume low, keep it to people who signed
 * the storm-alert consent, and move to a provider built for automated sends
 * before the list grows past that.
 *
 * Limits from CallRail's docs: 140 characters, 150 sends an hour, 1,000 a day.
 * Exceeding them returns 429 on every endpoint for the account, so callers
 * must stay under the caps below rather than find the edge.
 */
const LIVE_API = "https://api.callrail.com/v3";
/** Local test runs may point at a stand-in CallRail; production never can. */
const api = () =>
  process.env.NODE_ENV !== "production" && process.env.CALLRAIL_API_BASE ? process.env.CALLRAIL_API_BASE : LIVE_API;
export const TEXTS_PER_HOUR = 120;
export const TEXTS_PER_DAY = 800;

export type TextStatus = "sent" | "failed" | "no_provider" | "rate_limited";

export type Route = { accountId: string; companyId: string; from: string };
let route: { at: number; value: Route | null } | null = null;

const ten = (p: string) => p.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");

export function callrailConfigured(): boolean {
  return !!(process.env.CALLRAIL_API_KEY && ten(process.env.CALLRAIL_TEXT_FROM || "").length === 10);
}

/** An authenticated request to CallRail's API. */
export function callrailFetch(path: string, init?: RequestInit) {
  return fetch(`${api()}${path}`, {
    ...init,
    headers: {
      Authorization: `Token token="${process.env.CALLRAIL_API_KEY}"`,
      "Content-Type": "application/json",
    },
    cache: "no-store",
  });
}

/** Which account and company own the sending number, looked up once an hour. */
export async function callrailRoute(): Promise<Route | null> {
  const fresh = route && Date.now() - route.at < (route.value ? 3600e3 : 300e3);
  if (route && fresh) return route.value;
  const from = ten(process.env.CALLRAIL_TEXT_FROM || "");
  let value: Route | null = null;
  try {
    const accRes = await callrailFetch("/a.json");
    const accounts = accRes.ok ? ((await accRes.json()).accounts as Array<{ id: string }>) : [];
    outer: for (const a of accounts ?? []) {
      for (let page = 1; page <= 4; page++) {
        const r = await callrailFetch(`/a/${a.id}/trackers.json?status=active&per_page=250&page=${page}`);
        if (!r.ok) break;
        const j = (await r.json()) as {
          total_pages?: number;
          trackers?: Array<{ tracking_numbers?: string[]; sms_enabled?: boolean; company?: { id: string } }>;
        };
        const hit = (j.trackers ?? []).find((t) => (t.tracking_numbers ?? []).some((n) => ten(n) === from));
        if (hit) {
          if (!hit.sms_enabled) console.error("[text] CallRail number found but texting is not enabled on it");
          else if (hit.company?.id) value = { accountId: a.id, companyId: hit.company.id, from };
          break outer;
        }
        if (page >= (j.total_pages ?? 1)) break;
      }
    }
    if (!value) console.error("[text] CallRail sending number not found among active, text-enabled trackers");
  } catch (e) {
    console.error(`[text] CallRail lookup failed: ${(e as Error).message}`);
  }
  route = { at: Date.now(), value };
  return value;
}

/** Send one text. Never throws; the alert email does not depend on it. */
export async function sendCallRailText(to: string, content: string): Promise<TextStatus> {
  if (!callrailConfigured()) return "no_provider";
  if (!outboundAllowed()) {
    noteSuppressed("text:storm_alert");
    return "no_provider";
  }
  const customer = ten(to);
  if (customer.length !== 10 || content.length > TEXT_MAX) return "failed";
  const r0 = await callrailRoute();
  if (!r0) return "failed";
  try {
    const res = await callrailFetch(`/a/${r0.accountId}/text-messages.json`, {
      method: "POST",
      body: JSON.stringify({
        company_id: r0.companyId,
        tracking_number: r0.from,
        customer_phone_number: customer,
        content,
      }),
    });
    if (res.status === 429) return "rate_limited";
    if (res.ok) return "sent";
    console.error(`[text] CallRail send failed status=${res.status} body=${(await res.text()).slice(0, 200)}`);
    return "failed";
  } catch (e) {
    console.error(`[text] CallRail send error: ${(e as Error).message}`);
    return "failed";
  }
}
