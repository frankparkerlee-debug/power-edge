import { callrailConfigured, callrailFetch, callrailRoute } from "@/lib/callrailText";
import { sendMail } from "@/lib/sendMail";
import { site } from "@/lib/site";

/**
 * Phone calls into the lead portal.
 *
 * Every few minutes this reads the last week of calls from CallRail and adds
 * any that are not in the leads table yet, one row per call. It pulls rather
 * than waits for a webhook: a missed run is caught by the next one, and there
 * is no public endpoint for anyone to post fake calls to.
 *
 * Missed calls and voicemails also email the office with the caller's real
 * number. Forwarded calls show one fixed caller ID on the phone
 * (469-277-9594), so that email and the portal are where the number lives.
 *
 * Calls do not open a job in the pipeline. Too many are vendors and wrong
 * numbers; someone decides after talking to them.
 */
type Call = {
  id: string;
  answered?: boolean;
  direction?: string;
  duration?: number | null;
  start_time?: string;
  voicemail?: boolean;
  call_type?: string;
  customer_name?: string | null;
  formatted_customer_name?: string | null;
  customer_phone_number?: string | null;
  formatted_customer_location?: string | null;
  customer_city?: string | null;
  customer_state?: string | null;
  source?: string | null;
  source_name?: string | null;
  first_call?: boolean;
  landing_page_url?: string | null;
  referring_url?: string | null;
  utm_source?: string | null;
  utm_medium?: string | null;
  utm_campaign?: string | null;
  gclid?: string | null;
  recording_player?: string | null;
};

export type CallSyncResult = { ok: boolean; fetched: number; added: number; emailed: number; error?: string };

const FIELDS = [
  "source", "source_name", "first_call", "call_type", "landing_page_url", "referring_url",
  "utm_source", "utm_medium", "utm_campaign", "gclid", "formatted_customer_name",
  "formatted_customer_location",
].join(",");

/** The "Merit Dummy" line sits in the same CallRail company but is not PowerEdge. */
const notOurs = (c: Call) => /merit/i.test(c.source_name || "");

const rest = (path: string) => `${process.env.SUPABASE_URL}/rest/v1/${path}`;
const db = () => {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY as string;
  return { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
};

const esc = (t: string) =>
  t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function prettyPhone(e164: string | null | undefined): string {
  const d = (e164 || "").replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
  return d.length === 10 ? `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}` : e164 || "";
}

function length(sec: number | null | undefined): string {
  const s = Math.max(0, Math.round(sec || 0));
  return s >= 60 ? `${Math.floor(s / 60)} min ${s % 60} sec` : `${s} sec`;
}

export function callKind(c: Call): "answered" | "voicemail" | "missed" | "abandoned" {
  if (c.voicemail || /voicemail/.test(c.call_type || "")) return "voicemail";
  if (c.answered) return "answered";
  // CallRail's own spelling of this value is "abandonded".
  if (/abandon/.test(c.call_type || "")) return "abandoned";
  return "missed";
}

export function callMessage(c: Call): string {
  const kind = callKind(c);
  const what =
    kind === "answered" ? `Answered call, ${length(c.duration)}.`
    : kind === "voicemail" ? `Left a voicemail (${length(c.duration)}).`
    : kind === "abandoned" ? "Hung up before the call connected."
    : "Missed call, no voicemail.";
  const loc = c.formatted_customer_location || [c.customer_city, c.customer_state].filter(Boolean).join(", ");
  // Toll-free and blocked numbers come back as "(unavailable)".
  const where = /unavailable/i.test(loc) ? "" : loc;
  return [what, where ? `Phone is from ${where}.` : "", c.first_call ? "First call." : "Has called before."]
    .filter(Boolean)
    .join(" ");
}

function pathOf(url: string | null | undefined): string {
  if (!url) return "";
  try {
    return new URL(url).pathname;
  } catch {
    return "";
  }
}

export function callToLead(c: Call) {
  return {
    created_at: c.start_time,
    callrail_id: c.id,
    name: (c.formatted_customer_name || c.customer_name || "Unknown caller").slice(0, 120),
    phone: prettyPhone(c.customer_phone_number),
    service: "Phone call",
    message: callMessage(c),
    source: `Call · ${c.source_name || c.source || "CallRail"}`,
    page_path: pathOf(c.landing_page_url),
    referrer: c.referring_url || "",
    utm_source: c.utm_source || "",
    utm_medium: c.utm_medium || "",
    utm_campaign: c.utm_campaign || "",
    gclid: c.gclid || "",
    spam_score: 0,
  };
}

async function emailMissed(c: Call): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  const kind = callKind(c);
  const phone = prettyPhone(c.customer_phone_number);
  const name = c.formatted_customer_name || c.customer_name || "Unknown caller";
  const when = c.start_time
    ? new Date(c.start_time).toLocaleString("en-US", { timeZone: "America/Chicago", weekday: "short", hour: "numeric", minute: "2-digit" })
    : "";
  const html = `
    <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:520px;color:#0b0e13;line-height:1.5">
      <h2 style="margin:0 0 8px">${kind === "voicemail" ? "New voicemail" : "Missed call"}</h2>
      <p style="font-size:18px;margin:0 0 4px"><b>${esc(name)}</b></p>
      <p style="font-size:18px;margin:0 0 12px"><a href="tel:${esc(phone)}" style="color:#0c7a40">${esc(phone)}</a></p>
      <p>${esc(callMessage(c))}</p>
      <p><b>Came in on:</b> ${esc(c.source_name || c.source || "CallRail")}${when ? ` &middot; ${esc(when)}` : ""}</p>
      ${c.recording_player && kind === "voicemail" ? `<p><a href="${esc(c.recording_player)}" style="color:#0c7a40">Listen to the voicemail</a></p>` : ""}
      <p style="font-size:13px;color:#6b7280">Your phone shows 469-277-9594 for every business call. This is the caller's real number. It is also in the lead portal.</p>
    </div>`;
  const r = await sendMail({
    resendKey: key,
    kind: "missed-call",
    to: site.email,
    from: `PowerEdge Calls <leads@${site.domain}>`,
    subject: `${kind === "voicemail" ? "Voicemail" : "Missed call"}: ${name}, ${phone}`,
    html,
  });
  return r.ok;
}

export async function syncCallRailCalls(): Promise<CallSyncResult> {
  const out: CallSyncResult = { ok: true, fetched: 0, added: 0, emailed: 0 };
  if (!callrailConfigured()) return { ...out, ok: false, error: "CallRail is not connected" };
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return { ...out, ok: false, error: "database not connected" };
  }
  try {
    const route = await callrailRoute();
    if (!route) return { ...out, ok: false, error: "CallRail company not found" };
    const res = await callrailFetch(
      `/a/${route.accountId}/calls.json?company_id=${route.companyId}&date_range=recent&sort=start_time&order=desc&per_page=100&fields=${FIELDS}`,
    );
    if (!res.ok) return { ...out, ok: false, error: `CallRail calls ${res.status}` };
    const calls = (((await res.json()) as { calls?: Call[] }).calls ?? []).filter(
      (c) => c.id && c.direction === "inbound" && c.call_type !== "in_progress" && !notOurs(c),
    );
    out.fetched = calls.length;
    if (calls.length === 0) return out;

    const ids = calls.map((c) => `"${c.id}"`).join(",");
    const haveRes = await fetch(rest(`leads?select=callrail_id&callrail_id=in.(${ids})`), { headers: db(), cache: "no-store" });
    if (!haveRes.ok) return { ...out, ok: false, error: `leads lookup ${haveRes.status}` };
    const have = new Set(((await haveRes.json()) as Array<{ callrail_id: string }>).map((r) => r.callrail_id));
    const fresh = calls.filter((c) => !have.has(c.id));
    if (fresh.length === 0) return out;

    const ins = await fetch(rest("leads?on_conflict=callrail_id"), {
      method: "POST",
      headers: { ...db(), Prefer: "resolution=ignore-duplicates,return=minimal" },
      body: JSON.stringify(fresh.map(callToLead)),
    });
    if (!ins.ok) return { ...out, ok: false, error: `leads insert ${ins.status} ${(await ins.text()).slice(0, 160)}` };
    out.added = fresh.length;

    // Only calls from the last half hour ring the inbox, so a first run or a
    // catch-up after downtime does not send a week of old missed calls.
    for (const c of fresh) {
      const kind = callKind(c);
      const recent = c.start_time ? Date.now() - Date.parse(c.start_time) < 30 * 60_000 : false;
      if (recent && (kind === "missed" || kind === "voicemail") && (await emailMissed(c))) out.emailed++;
    }
    return out;
  } catch (e) {
    return { ...out, ok: false, error: (e as Error).message };
  }
}
