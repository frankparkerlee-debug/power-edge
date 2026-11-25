import { callrailConfigured, callrailFetch, callrailRoute } from "@/lib/callrailText";
import { prettyPhone } from "@/lib/callrailCalls";
import { sendMail } from "@/lib/sendMail";
import { site } from "@/lib/site";
import { alertWhat, replyKind, replySummary, type ReplyKind } from "@/lib/textReplies";

/**
 * Texts into the lead portal.
 *
 * Runs with the call sync every 5 minutes. Reads the CallRail conversations on
 * the business number that had a message in the last few days, and handles
 * every incoming text not seen before:
 *
 *   - STOP (and the other opt-out words) ends storm alerts for that number in
 *     our own list. CallRail and the carrier block further texts on their
 *     side; this keeps our list from trying, and stops the alert emails too.
 *   - Anything else becomes a lead, matched to the storm-alert sign-up when
 *     the number is on the list, and emails the office right away.
 *
 * One lead per conversation over a few days: a homeowner who sends three texts
 * while setting up a time is one lead with three lines, not three leads. Each
 * new text still emails, because each one is waiting on an answer.
 *
 * Answers go out from CallRail by a person. Nothing here texts anyone.
 */

type Msg = { id: string; direction: string; content?: string | null; created_at: string };
type Conversation = {
  id: string;
  customer_name?: string | null;
  formatted_customer_name?: string | null;
  customer_phone_number?: string | null;
  last_message_at?: string;
  tracker_name?: string | null;
  recent_messages?: Array<Omit<Msg, "id">>;
};
type Signup = {
  id: string;
  name: string;
  email: string | null;
  address: string;
  zip: string | null;
  created_at: string;
};
type Row = {
  id: string;
  conversation_id: string;
  received_at: string;
  phone: string;
  content: string;
  kind: ReplyKind;
  signup_id: string | null;
  alert_reply: boolean;
};

export type TextSyncResult = {
  ok: boolean;
  conversations: number;
  newTexts: number;
  leads: number;
  updated: number;
  emailed: number;
  optedOut: number;
  error?: string;
};

/** How far back a conversation is read, and how long a lead stays open to more texts. */
const WINDOW_MS = 3 * 24 * 3600e3;
/** Only texts this fresh email the office, so a first run or catch-up does not flood it. */
const EMAIL_FRESH_MS = 30 * 60_000;
/** Conversations read in full per run; the rest wait five minutes. */
const MAX_FETCH = 15;

const notOurs = (c: Conversation) => /merit/i.test(c.tracker_name || "");

const rest = (path: string) => `${process.env.SUPABASE_URL}/rest/v1/${path}`;
const db = () => {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY as string;
  return { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
};
const esc = (t: string) =>
  t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const iso = (t: string) => new Date(t).toISOString();
const ct = (t: string) =>
  new Date(t).toLocaleString("en-US", { timeZone: "America/Chicago", weekday: "short", hour: "numeric", minute: "2-digit" });

async function json<T>(res: Response, fallback: T): Promise<T> {
  return res.ok ? ((await res.json()) as T) : fallback;
}

/** Conversations with any message inside the window, newest first. */
async function recentConversations(accountId: string, companyId: string, since: number): Promise<Conversation[]> {
  const out: Conversation[] = [];
  for (let page = 1; page <= 3; page++) {
    const res = await callrailFetch(`/a/${accountId}/text-messages.json?company_id=${companyId}&per_page=50&page=${page}`);
    if (!res.ok) throw new Error(`CallRail texts ${res.status}`);
    const j = (await res.json()) as { conversations?: Conversation[]; total_pages?: number };
    const list = j.conversations ?? [];
    const inWindow = list.filter((c) => c.last_message_at && Date.parse(c.last_message_at) >= since);
    out.push(...inWindow);
    if (inWindow.length < list.length || page >= (j.total_pages ?? 1)) break;
  }
  return out;
}

async function messagesOf(accountId: string, convId: string): Promise<Msg[]> {
  const res = await callrailFetch(`/a/${accountId}/text-messages/${convId}.json?per_page=100`);
  if (!res.ok) throw new Error(`CallRail conversation ${res.status}`);
  const msgs = ((await res.json()) as { messages?: Msg[] }).messages ?? [];
  return msgs.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
}

async function signupFor(phone: string): Promise<Signup | null> {
  const res = await fetch(
    rest(`alert_signups?select=id,name,email,address,zip,created_at&phone=eq.${encodeURIComponent(phone)}&order=created_at.desc&limit=1`),
    { headers: db(), cache: "no-store" },
  );
  return (await json<Signup[]>(res, []))[0] ?? null;
}

async function optOut(phone: string, at: string): Promise<number> {
  const res = await fetch(rest(`alert_signups?phone=eq.${encodeURIComponent(phone)}&opted_out_at=is.null`), {
    method: "PATCH",
    headers: { ...db(), Prefer: "return=representation" },
    body: JSON.stringify({ opted_out_at: at }),
  });
  return (await json<unknown[]>(res, [])).length;
}

const ALERT_SOURCE = "Text · storm alert reply";

/** The open lead for this conversation, if one was made in the window. */
async function openLead(convId: string, since: number): Promise<{ id: string; message: string; alert: boolean } | null> {
  const r = await fetch(
    rest(`text_replies?select=lead_id&conversation_id=eq.${encodeURIComponent(convId)}&lead_id=not.is.null&received_at=gte.${new Date(since).toISOString()}&order=received_at.desc&limit=1`),
    { headers: db(), cache: "no-store" },
  );
  const leadId = (await json<Array<{ lead_id: string }>>(r, []))[0]?.lead_id;
  if (!leadId) return null;
  const l = await fetch(rest(`leads?select=id,message,source&id=eq.${leadId}`), { headers: db(), cache: "no-store" });
  const lead = (await json<Array<{ id: string; message: string | null; source: string | null }>>(l, []))[0];
  return lead ? { id: lead.id, message: lead.message || "", alert: lead.source === ALERT_SOURCE } : null;
}

async function emailOffice(
  c: Conversation,
  rows: Row[],
  signup: Signup | null,
  alertText: string | null,
): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  const phone = prettyPhone(c.customer_phone_number);
  const name = signup?.name || c.formatted_customer_name || c.customer_name || "Unknown texter";
  const wantsCheck = alertText !== null && rows.some((r) => r.kind === "yes");
  const lines = rows
    .map((r) => `<p style="margin:0 0 6px;font-size:17px">“${esc(r.content)}” <span style="font-size:13px;color:#6b7280">${esc(ct(r.received_at))}</span></p>`)
    .join("");
  const html = `
    <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:520px;color:#0b0e13;line-height:1.5">
      <h2 style="margin:0 0 8px">${wantsCheck ? "Wants a free roof check" : "New text"}</h2>
      <p style="font-size:18px;margin:0 0 4px"><b>${esc(name)}</b></p>
      <p style="font-size:18px;margin:0 0 4px"><a href="tel:${esc(phone)}" style="color:#0c7a40">${esc(phone)}</a></p>
      ${signup ? `<p style="margin:0 0 12px">${esc(signup.address)}</p>` : `<p style="margin:0 0 12px;color:#6b7280">Not on the storm-alert list, so no address on file.</p>`}
      ${lines}
      ${alertText ? `<p style="margin-top:14px;font-size:14px;color:#374151"><b>Replying to our alert:</b> ${esc(alertText)}</p>` : ""}
      ${signup?.email ? `<p style="font-size:14px"><b>Email:</b> ${esc(signup.email)}</p>` : ""}
      <p style="font-size:13px;color:#6b7280">Answer from CallRail so the reply comes from ${esc(site.phone)}. This is also in the lead portal.</p>
    </div>`;
  const r = await sendMail({
    resendKey: key,
    kind: "text-reply",
    to: site.email,
    from: `PowerEdge Texts <leads@${site.domain}>`,
    subject: `${wantsCheck ? "Roof check by text" : "New text"}: ${name}, ${phone}`,
    html,
  });
  return r.ok;
}

export async function syncCallRailTexts(): Promise<TextSyncResult> {
  const out: TextSyncResult = { ok: true, conversations: 0, newTexts: 0, leads: 0, updated: 0, emailed: 0, optedOut: 0 };
  if (!callrailConfigured()) return { ...out, ok: false, error: "CallRail is not connected" };
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return { ...out, ok: false, error: "database not connected" };
  }
  try {
    const route = await callrailRoute();
    if (!route) return { ...out, ok: false, error: "CallRail company not found" };
    const since = Date.now() - WINDOW_MS;
    const convs = (await recentConversations(route.accountId, route.companyId, since)).filter(
      (c) => c.id && c.customer_phone_number && !notOurs(c),
    );

    // What is already handled, so only new incoming texts are read in full.
    const seenRes = await fetch(
      rest(`text_replies?select=id,conversation_id,received_at&received_at=gte.${new Date(since).toISOString()}`),
      { headers: db(), cache: "no-store" },
    );
    if (!seenRes.ok) return { ...out, ok: false, error: `text_replies lookup ${seenRes.status}` };
    const seen = await seenRes.json() as Array<{ id: string; conversation_id: string; received_at: string }>;
    const seenIds = new Set(seen.map((s) => s.id));
    const latestSeen = new Map<string, number>();
    for (const s of seen) latestSeen.set(s.conversation_id, Math.max(latestSeen.get(s.conversation_id) ?? 0, Date.parse(s.received_at)));

    const pending = convs.filter((c) =>
      (c.recent_messages ?? []).some(
        (m) => m.direction === "incoming" && Date.parse(m.created_at) >= since && Date.parse(m.created_at) > (latestSeen.get(c.id) ?? 0),
      ),
    );
    out.conversations = pending.length;

    for (const c of pending.slice(0, MAX_FETCH)) {
      const phone = c.customer_phone_number as string;
      const msgs = await messagesOf(route.accountId, c.id);
      const incoming = msgs.filter((m) => m.direction === "incoming" && Date.parse(m.created_at) >= since && !seenIds.has(m.id));
      if (incoming.length === 0) continue;

      // What each text is answering: the last thing we sent before it. Read
      // per text, because a "Hello" from Sunday and a "Yes" to tonight's alert
      // can arrive in the same pass.
      const answering = (m: { created_at: string }) =>
        msgs.filter((o) => o.direction === "outgoing" && Date.parse(o.created_at) < Date.parse(m.created_at)).pop();
      const signup = await signupFor(phone);

      // Claim the texts first. A row that already exists is skipped, so two
      // overlapping runs never email the same text twice.
      const claim = await fetch(rest("text_replies?on_conflict=id"), {
        method: "POST",
        headers: { ...db(), Prefer: "resolution=ignore-duplicates,return=representation" },
        body: JSON.stringify(
          incoming.map((m) => ({
            id: m.id,
            conversation_id: c.id,
            received_at: iso(m.created_at),
            phone,
            content: (m.content || "").slice(0, 1600),
            kind: replyKind(m.content || ""),
            signup_id: signup?.id ?? null,
            alert_reply: alertWhat(answering(m)?.content) !== null,
          })),
        ),
      });
      if (!claim.ok) return { ...out, ok: false, error: `text_replies insert ${claim.status} ${(await claim.text()).slice(0, 160)}` };
      const fresh = (await claim.json()) as Row[];
      if (fresh.length === 0) continue;
      out.newTexts += fresh.length;

      const stops = fresh.filter((r) => r.kind === "stop");
      if (stops.length) {
        const n = await optOut(phone, stops[0].received_at);
        out.optedOut += n;
        await fetch(rest(`text_replies?id=in.(${stops.map((s) => `"${s.id}"`).join(",")})`), {
          method: "PATCH",
          headers: { ...db(), Prefer: "return=minimal" },
          body: JSON.stringify({ opted_out: n > 0 }),
        });
      }

      const talk = fresh
        .filter((r) => r.kind !== "stop")
        .sort((a, b) => Date.parse(a.received_at) - Date.parse(b.received_at));
      if (talk.length === 0) continue;

      // Group consecutive texts by the message they answer, so each group is
      // filed with the right context.
      const groups: Array<{ out: Msg | undefined; rows: Row[] }> = [];
      for (const r of talk) {
        const o = answering({ created_at: r.received_at });
        const last = groups[groups.length - 1];
        if (last && last.out?.id === o?.id) last.rows.push(r);
        else groups.push({ out: o, rows: [r] });
      }

      for (const { out: sent, rows } of groups) {
        const alert = alertWhat(sent?.content);
        // A reply to a storm alert is its own lead, the one most worth
        // answering, unless the open lead is already an alert reply.
        const open = await openLead(c.id, since);
        const join = open && (!alert || open.alert) ? open : null;
        const line = replySummary(rows.map((r) => r.content), alert, !!join);
        let leadId: string | null = null;
        if (join) {
          const res = await fetch(rest(`leads?id=eq.${join.id}`), {
            method: "PATCH",
            headers: { ...db(), Prefer: "return=minimal" },
            body: JSON.stringify({ message: `${join.message} ${line}`.trim().slice(0, 2000) }),
          });
          if (res.ok) {
            leadId = join.id;
            out.updated++;
          }
        } else {
          const res = await fetch(rest("leads?on_conflict=callrail_id&select=id"), {
            method: "POST",
            headers: { ...db(), Prefer: "resolution=ignore-duplicates,return=representation" },
            body: JSON.stringify({
              created_at: rows[0].received_at,
              callrail_id: `text:${rows[0].id}`,
              name: (signup?.name || c.formatted_customer_name || c.customer_name || "Unknown texter").slice(0, 120),
              phone: prettyPhone(phone),
              email: signup?.email ?? null,
              address: signup?.address ?? null,
              zip: signup?.zip ?? null,
              service: alert ? "Roof check (alert reply)" : "Text",
              message: line,
              source: alert ? ALERT_SOURCE : `Text · ${c.tracker_name || "CallRail"}`,
              spam_score: 0,
            }),
          });
          if (!res.ok) return { ...out, ok: false, error: `leads insert ${res.status} ${(await res.text()).slice(0, 160)}` };
          leadId = ((await res.json()) as Array<{ id: string }>)[0]?.id ?? null;
          if (leadId) out.leads++;
        }

        const recent = rows.some((r) => Date.now() - Date.parse(r.received_at) < EMAIL_FRESH_MS);
        const emailed = recent ? await emailOffice(c, rows, signup, alert ? (sent?.content ?? null) : null) : false;
        if (emailed) out.emailed++;
        await fetch(rest(`text_replies?id=in.(${rows.map((r) => `"${r.id}"`).join(",")})`), {
          method: "PATCH",
          headers: { ...db(), Prefer: "return=minimal" },
          body: JSON.stringify({ lead_id: leadId, emailed }),
        });
      }
    }
    return out;
  } catch (e) {
    return { ...out, ok: false, error: (e as Error).message };
  }
}
