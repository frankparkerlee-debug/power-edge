/**
 * Rep applicants: the reply they get, the nurture that follows, and the
 * handoff to the sales lead who interviews them.
 *
 * Why this exists (2026-11-29): five people applied through /careers in
 * November and heard nothing back. The form posted to /api/lead, which emailed
 * the office inbox and stopped. Nobody owned the next step, and applicants are
 * kept out of the homeowner sequence on purpose. Now an application does three
 * things on its own:
 *
 *   1. tells the applicant what happens next, with a link to book the call;
 *   2. hands the person to the sales lead with one-tap call and text links,
 *      and nudges them once more a day later;
 *   3. follows the applicant up on day 2 and day 5 if the thread goes quiet.
 *
 * Email only. No text provider is connected (see sendText in
 * lib/stormWarnings.ts), so an applicant who gave no email gets steps 2 and 3
 * only in the sense that the sales lead texts them from the handoff email.
 *
 * The HTML blocks mirror lib/emails.ts (same tokens, same shell) and are
 * repeated here because that file's blocks are private to it and it is owned
 * by the homeowner flows.
 */
import { site } from "./site";
import { sendMail } from "./sendMail";

// ---- Who interviews --------------------------------------------------------
const recruiterName = process.env.RECRUITER_NAME || "Zach Delgado";
export const RECRUITER = {
  name: recruiterName,
  first: recruiterName.split(" ")[0],
  email: process.env.RECRUITER_EMAIL || "zdelgado@poweredgetx.com",
};

/**
 * Where an applicant books the call: a Google Calendar appointment page or a
 * Calendly link on the recruiter's calendar. Optional. Without it every email
 * says "reply with two times that work".
 */
export const interviewUrl = () => (process.env.INTERVIEW_BOOKING_URL || "").trim();

// ---- The applicant ---------------------------------------------------------
export type Applicant = {
  name: string;
  first: string;
  phone: string;
  email: string;
  /** Knocker, Closer, Team lead, Regional leader, or "" when not picked. */
  role: string;
  experience: string;
  city: string;
  note: string;
  /** Where the application came from, e.g. "careers · chatgpt.com". */
  source: string;
  receivedAt: string;
};

const blank = (v: string) => (/^(not picked|not given)$/i.test(v.trim()) ? "" : v.trim());

/** Pulls the role, experience, city and note out of the RepApply message line. */
export function parseApplicant(
  lead: { name: string; phone: string; email: string; service: string; message: string; receivedAt: string },
  source: string,
): Applicant {
  const m = lead.message || "";
  const pick = (k: string) => blank(new RegExp(`${k}:\\s*([^;]*)`, "i").exec(m)?.[1] || "");
  const fromService = /application:\s*(.+)$/i.exec(lead.service || "")?.[1]?.trim() || "";
  const note = (/note:\s*([\s\S]*)$/i.exec(m)?.[1] || "").trim();
  return {
    name: lead.name.trim(),
    first: lead.name.trim().split(/\s+/)[0] || "there",
    phone: lead.phone.trim(),
    email: lead.email.trim(),
    role: fromService || pick("role"),
    experience: pick("experience"),
    city: pick("city"),
    note,
    source,
    receivedAt: lead.receivedAt,
  };
}

// ---- Brand tokens (email-safe) ---------------------------------------------
const INK = "#0b0e13";
const LIME = "#7FFBAE";
const LIME_DEEP = "#0c7a40";
const PAPER = "#f5f6f4";
const CARD = "#ffffff";
const TEXT = "#1a1d23";
const MUTED = "#5b6472";
const LINE = "#e6e8e4";
const FONT =
  "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const LOGO_URL = `${site.url}/brand/email-logo-on-dark.png`;

export function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] || c);
}

function e164(phone: string) {
  const d = phone.replace(/\D/g, "");
  if (d.length === 10) return `+1${d}`;
  if (d.length === 11 && d.startsWith("1")) return `+${d}`;
  return phone.trim();
}
const telHref = (phone: string) => `tel:${e164(phone)}`;
/** `?&body=` is the one form both iOS and Android honor. */
const smsHref = (phone: string, body: string) => `sms:${e164(phone)}?&body=${encodeURIComponent(body)}`;

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", {
    timeZone: "America/Chicago",
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

const logo = () =>
  `<img src="${LOGO_URL}" width="132" height="34" alt="PowerEdge" style="display:block;border:0;outline:none;text-decoration:none;width:132px;height:34px;font-family:${FONT};font-size:20px;font-weight:800;color:#ffffff;" />`;

const h1 = (t: string) =>
  `<h1 class="pe-h1" style="margin:0 0 14px;font-family:${FONT};font-size:27px;line-height:33px;font-weight:800;letter-spacing:-0.4px;color:${INK};">${t}</h1>`;
const p = (t: string) =>
  `<p style="margin:0 0 16px;font-family:${FONT};font-size:16px;line-height:26px;color:${TEXT};">${t}</p>`;
const small = (t: string) =>
  `<p style="margin:14px 0 0;font-family:${FONT};font-size:14px;line-height:22px;color:${MUTED};">${t}</p>`;
const eyebrow = (t: string) =>
  `<p style="margin:0 0 10px;font-family:${FONT};font-size:12px;line-height:16px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:${LIME_DEEP};">${t}</p>`;
const section = (t: string) =>
  `<p style="margin:26px 0 8px;font-family:${FONT};font-size:12px;line-height:16px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:${MUTED};">${t}</p>`;

function button(label: string, href: string, variant: "primary" | "quiet" = "primary") {
  const bg = variant === "primary" ? LIME : CARD;
  const edge = variant === "primary" ? LIME : INK;
  return `
  <table role="presentation" class="pe-btn" cellpadding="0" cellspacing="0" style="margin:18px 0 8px;display:inline-table;">
    <tr>
      <td align="center" bgcolor="${bg}" style="background:${bg};border:2px solid ${edge};border-radius:10px;">
        <a href="${href}" target="_blank"
           style="display:inline-block;padding:14px 30px;font-family:${FONT};font-size:16px;line-height:20px;font-weight:800;color:${INK};text-decoration:none;border-radius:10px;white-space:nowrap;">
          ${label}
        </a>
      </td>
    </tr>
  </table>`;
}

function keyPanel(k: { label: string; value: string; sub?: string }) {
  return `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 22px;">
    <tr><td bgcolor="${INK}" style="background:${INK};border-radius:12px;padding:20px 22px 22px;">
      <p style="margin:0 0 8px;font-family:${FONT};font-size:12px;line-height:16px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:#9aa3b0;">${k.label}</p>
      <p class="pe-key" style="margin:0;font-family:${FONT};font-size:30px;line-height:36px;font-weight:800;letter-spacing:-0.5px;color:${LIME};">${k.value}</p>
      ${k.sub ? `<p style="margin:10px 0 0;font-family:${FONT};font-size:15px;line-height:23px;color:#d6dbe1;">${k.sub}</p>` : ""}
    </td></tr>
  </table>`;
}

type Row = [label: string, value: string];
function rows(list: Array<Row | false | null | undefined | "">) {
  const r = list.filter(Boolean) as Row[];
  if (!r.length) return "";
  return `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 6px;border-top:1px solid ${LINE};">
    ${r
      .map(
        ([k, v]) => `<tr>
      <td valign="top" style="padding:11px 14px 11px 0;border-bottom:1px solid ${LINE};font-family:${FONT};font-size:14px;line-height:20px;color:${MUTED};">${k}</td>
      <td valign="top" align="right" style="padding:11px 0;border-bottom:1px solid ${LINE};font-family:${FONT};font-size:14px;line-height:20px;font-weight:600;color:${TEXT};text-align:right;">${v}</td>
    </tr>`,
      )
      .join("")}
  </table>`;
}

function steps(items: string[]) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 14px;">
    ${items
      .map(
        (step, i) => `<tr>
          <td width="36" valign="top" style="padding:8px 0;">
            <span style="display:inline-block;width:24px;height:24px;background:${INK};color:${LIME};border-radius:12px;text-align:center;line-height:24px;font-weight:800;font-size:13px;font-family:${FONT};">${i + 1}</span>
          </td>
          <td valign="top" style="padding:9px 0;font-family:${FONT};font-size:15px;line-height:23px;color:${TEXT};">${step}</td>
        </tr>`,
      )
      .join("")}
  </table>`;
}

function shell({ preheader, body, applicant = false }: { preheader: string; body: string; applicant?: boolean }) {
  const muted = "#6b7280";
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<meta name="color-scheme" content="light only"/>
<meta name="supported-color-schemes" content="light only"/>
<style>
  @media only screen and (max-width:480px) {
    .pe-pad { padding-left:22px !important; padding-right:22px !important; }
    .pe-btn { width:100% !important; display:table !important; }
    .pe-btn a { display:block !important; }
    .pe-h1 { font-size:24px !important; line-height:30px !important; }
    .pe-key { font-size:27px !important; line-height:33px !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:${PAPER};">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${preheader}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${PAPER};padding:20px 10px 28px;">
    <tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;">
        <tr><td class="pe-pad" bgcolor="${INK}" style="background:${INK};border-radius:14px 14px 0 0;padding:20px 32px;">
          <a href="${site.url}" target="_blank" style="text-decoration:none;">${logo()}</a>
        </td></tr>
        <tr><td class="pe-pad" style="background:${CARD};border-radius:0 0 14px 14px;padding:32px 32px 34px;">
          ${body}
        </td></tr>
        <tr><td class="pe-pad" style="padding:22px 32px 0;font-family:${FONT};font-size:13px;line-height:20px;color:${muted};">
          <strong style="color:${TEXT};">PowerEdge</strong> &middot; ${site.legalEntity}<br/>
          ${site.mailingAddress}<br/>
          <a href="${site.phoneHref}" style="color:${muted};font-weight:700;text-decoration:none;white-space:nowrap;">${site.phone}</a> &middot; <a href="${site.url}" style="color:${muted};text-decoration:none;">${site.domain}</a>
          ${
            applicant
              ? `<br/><br/>You&rsquo;re getting this because you applied at ${site.domain}/careers.
          <a href="mailto:${site.email}?subject=Unsubscribe" style="color:${muted};text-decoration:underline;">Unsubscribe</a>, or reply STOP.`
              : ""
          }
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

// ---- What the applicant gets -----------------------------------------------
export type Mail = { subject: string; html: string };

const roleWord = (a: Applicant) => (a.role ? a.role.toLowerCase() : "");
const isCloser = (a: Applicant) => /clos|lead|region/i.test(a.role);

/** The booking button when a calendar is wired, the reply line either way. */
function bookBlock() {
  const url = interviewUrl();
  const reply = `Reply to this email with two times that work, or text ${site.textNumber}.`;
  return url
    ? button(`Pick a time with ${esc(RECRUITER.first)}`, url) + small(`Rather not click? ${reply}`)
    : p(`Want to skip the phone tag? ${reply}`);
}

export function applicantConfirm(a: Applicant): Mail {
  const role = roleWord(a);
  return {
    subject: `Got your application, ${a.first}. Here's what happens next.`,
    html: shell({
      preheader: `${RECRUITER.first} calls every applicant himself, within one business day.`,
      applicant: true,
      body:
        eyebrow("Your application") +
        h1(`Got it, ${esc(a.first)}.`) +
        p(
          `${esc(RECRUITER.name)} runs sales at PowerEdge and calls every applicant himself. Expect his call or text within one business day${
            role ? ` about the ${esc(role)} role` : ""
          }.`,
        ) +
        keyPanel({
          label: "Next step",
          value: `A 10-minute call with ${esc(RECRUITER.first)}`,
          sub: "The role, your part of DFW, and the math that goes in your agreement. Bring questions.",
        }) +
        bookBlock() +
        section("Have ready") +
        steps([
          "The cities you can work. Every area has one owner, so where you live matters.",
          isCloser(a)
            ? "Your storm or in-home sales history: roofs sold, where, and what you closed at."
            : "Any sales history. None is fine for knockers; we train the door and the app.",
          "Your questions about pay. All of it is public at " +
            `<a href="${site.url}/careers" style="color:${LIME_DEEP};font-weight:700;">${site.domain}/careers</a>.`,
        ]) +
        small(
          `Everyone at PowerEdge is a 1099 contractor on commission. Knockers get $50 every time the homeowner is there for an inspection they booked, on the weekly pay run. Closers earn from gross profit with the cost side fixed in writing.`,
        ),
    }),
  };
}

export function applicantWeekOne(a: Applicant): Mail {
  const closer = isCloser(a);
  const firstTwo = closer
    ? [
        `A 10-minute call with ${esc(RECRUITER.first)} about your territory and your numbers.`,
        "Set up in the app on your phone: agreement, W-9, direct deposit, a short compliance check. About 30 minutes.",
        "A ride-along: inspections, the verdict in writing, pricing and signing on your phone.",
        "Your own inspections. Knockers book straight into your calendar. 50% of gross profit on roofs you find, 35% on your knockers&rsquo;, 30% on company leads, and $600 a week for your first 6 weeks as an advance.",
      ]
    : [
        `A 10-minute call with ${esc(RECRUITER.first)} about where you&rsquo;ll work.`,
        "Set up in the app on your phone: agreement, W-9, direct deposit, a short compliance check. About 30 minutes.",
        "A ride-along with a lead on a street where hail was reported.",
        "Your own doors. The map shows every house in the path of reported hail, with the date and stone size for each, and you book the inspection from the porch. $50 every time the homeowner is there for one you booked, paid weekly, plus 15% of gross profit on roofs you book.",
      ];
  return {
    subject: `Your first two weeks at PowerEdge, ${a.first}`,
    html: shell({
      preheader: "Call, set up on your phone, one ride-along, then your own doors.",
      applicant: true,
      body:
        eyebrow("What to expect") +
        h1("Your first two weeks, in four steps.") +
        p(
          `If you and ${esc(RECRUITER.first)} have already talked, ignore this one. If not, here is the whole path from application to your first ${
            closer ? "inspection" : "door"
          }.`,
        ) +
        steps(firstTwo) +
        p(
          `Texas doesn&rsquo;t license roofing sales, but most DFW cities want a solicitor&rsquo;s permit before you knock. We walk you through each city&rsquo;s permit; it doesn&rsquo;t hold up your first door.`,
        ) +
        bookBlock(),
    }),
  };
}

export function applicantLastCall(a: Applicant): Mail {
  return {
    subject: `Last one from us, ${a.first}`,
    html: shell({
      preheader: "We hire in small groups so every new rep gets a ride-along. The next group is filling now.",
      applicant: true,
      body:
        eyebrow("Still interested?") +
        h1("The next group is filling now.") +
        p(
          `We bring reps on in small groups so each one gets a ride-along with a lead, and we&rsquo;re filling the next one. If you still want in, pick a time with ${esc(
            RECRUITER.first,
          )} or reply with two times that work.`,
        ) +
        p("If not, no hard feelings. This is the last email from us about it."),
      // bookBlock is appended below so the button sits after the ask.
    }),
  };
}
// The button belongs after the ask; shell() is built once, so splice it in.
const withBook = (m: Mail) => ({ ...m, html: m.html.replace("This is the last email from us about it.</p>", `This is the last email from us about it.</p>${bookBlock()}`) });

/** Day offsets start at the application, like the homeowner sequence. */
export const applicantSequence: Array<{ key: string; delayDays: number; build: (a: Applicant) => Mail }> = [
  { key: "confirm", delayDays: 0, build: applicantConfirm },
  { key: "week-one", delayDays: 2, build: applicantWeekOne },
  { key: "last-call", delayDays: 5, build: (a) => withBook(applicantLastCall(a)) },
];

// ---- What the sales lead gets ----------------------------------------------
function reachButtons(a: Applicant) {
  const text = `Hi ${a.first}, this is ${RECRUITER.first} with PowerEdge. You applied${
    a.role ? ` for the ${roleWord(a)} role` : ""
  } at ${site.domain}. When's a good time for a 10-minute call?`;
  return (
    `<div>` +
    button(`Call ${esc(a.first)}`, telHref(a.phone)) +
    `&nbsp;&nbsp;` +
    button(`Text ${esc(a.first)}`, smsHref(a.phone, text), "quiet") +
    `</div>`
  );
}

function applicantRows(a: Applicant) {
  return rows([
    ["Role", esc(a.role || "Not picked")],
    ["Experience", esc(a.experience || "Not picked")],
    ["City", esc(a.city || "Not given")],
    ["Phone", `<a href="${telHref(a.phone)}" style="color:${TEXT};text-decoration:none;">${esc(a.phone)}</a>`],
    ["Email", a.email ? `<a href="mailto:${esc(a.email)}" style="color:${TEXT};text-decoration:none;">${esc(a.email)}</a>` : "Not given"],
    ["Applied", esc(when(a.receivedAt))],
    ["Came from", esc(a.source || "direct")],
  ]);
}

export function recruiterHandoff(a: Applicant): Mail {
  const role = roleWord(a);
  const booked = interviewUrl();
  return {
    subject: `Applicant: ${a.name} · ${a.role || "role not picked"} · ${a.city || "city not given"}`,
    html: shell({
      preheader: `${a.name} applied${role ? ` as a ${role}` : ""}. Call within one business day.`,
      body:
        eyebrow("New applicant") +
        h1(`${esc(a.name)} applied${role ? ` as a ${esc(role)}` : ""}.`) +
        keyPanel({
          label: "Call within one business day",
          value: `<a href="${telHref(a.phone)}" style="color:${LIME};text-decoration:none;">${esc(a.phone)}</a>`,
          sub: `They were told ${esc(RECRUITER.first)} calls every applicant himself${
            booked ? ", and may already have booked a time on your calendar" : ""
          }.`,
        }) +
        reachButtons(a) +
        section("The application") +
        applicantRows(a) +
        (a.note ? section("Their note") + p(esc(a.note)) : "") +
        small(
          `${esc(a.first)} also gets two follow-ups from us (day 2 and day 5) with the first-two-weeks path and a last call.${
            a.email ? " Reply to this email and it goes to the applicant." : " No email was given, so text is the only way to reach them."
          } All applications: <a href="${site.url}/admin/leads" style="color:${MUTED};">${site.domain}/admin/leads</a>.`,
        ),
    }),
  };
}

export function recruiterNudge(a: Applicant): Mail {
  return {
    subject: `Still open? ${a.name}, applied ${when(a.receivedAt)}`,
    html: shell({
      preheader: `If you've already reached ${a.first}, ignore this.`,
      body:
        eyebrow("Applicant, day 2") +
        h1(`Reached ${esc(a.first)} yet?`) +
        p(`If so, ignore this. If not, here&rsquo;s the number again. Applicants who don&rsquo;t hear back in two days are usually working for someone else by day five.`) +
        reachButtons(a) +
        applicantRows(a),
    }),
  };
}

// ---- Send it all -----------------------------------------------------------
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const from = `PowerEdge <hello@${site.domain}>`;

/**
 * Handoff to the sales lead now (office copied), nudge in a day; applicant's
 * confirmation now, follow-ups on day 2 and 5 via Resend scheduled sends.
 * Sequential with a throttle, like the homeowner sequence. Fire-and-forget:
 * never throws, every send is logged by sendMail.
 */
export async function enqueueApplicantFlow(opts: { resendKey: string; applicant: Applicant }) {
  const { resendKey, applicant: a } = opts;
  const at = (days: number) => (days > 0 ? new Date(Date.now() + days * 86400000).toISOString() : undefined);

  const handoff = recruiterHandoff(a);
  await sendMail({
    resendKey,
    kind: "applicant-handoff",
    to: [RECRUITER.email, site.email],
    subject: handoff.subject,
    html: handoff.html,
    from: `PowerEdge Site <leads@${site.domain}>`,
    replyTo: a.email || undefined,
  });
  await sleep(600);

  const nudge = recruiterNudge(a);
  await sendMail({
    resendKey,
    kind: "applicant-nudge",
    to: RECRUITER.email,
    subject: nudge.subject,
    html: nudge.html,
    from: `PowerEdge Site <leads@${site.domain}>`,
    replyTo: a.email || undefined,
    scheduledAt: at(1),
  });
  await sleep(600);

  if (!a.email) return;
  for (const step of applicantSequence) {
    const m = step.build(a);
    await sendMail({
      resendKey,
      kind: `applicant:${step.key}`,
      to: a.email,
      subject: m.subject,
      html: m.html,
      from,
      replyTo: RECRUITER.email,
      scheduledAt: at(step.delayDays),
      headers: {
        "List-Unsubscribe": `<mailto:${site.email}?subject=Unsubscribe>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    });
    await sleep(600);
  }
}
