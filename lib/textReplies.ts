/**
 * How an incoming text is read. Pure functions, no I/O, so they can be checked
 * on their own.
 */

export type ReplyKind = "stop" | "yes" | "reply";

const norm = (t: string) =>
  t
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/**
 * Opt-out words. The single words are the carrier-standard keywords plus the
 * ones the FCC's 2025 revocation rule names. A text that is one of them, or
 * says it in a short phrase, ends storm alerts for that number. When in doubt
 * this errs toward stopping: a wrong stop costs one alert, a missed one is a
 * text to someone who said no.
 */
const STOP_WORDS = new Set([
  "stop", "stopall", "stop all", "unsubscribe", "cancel", "end", "quit", "revoke",
  "optout", "opt out", "remove", "remove me",
]);
const STOP_PHRASES = [
  /\bstop (texting|sending|messaging|contacting|the texts|these texts|texts)\b/,
  /\b(dont|do not|never) (text|message|contact)\b/,
  /\bunsubscribe\b/,
  /\bopt (me )?out\b/,
  /\bremove me\b/,
  /\btake me off\b/,
  /\bno more (texts|messages|alerts)\b/,
];

const YES = /^(yes|y|yeah|yep|yup|ya|sure|ok|okay|please|absolutely|definitely|interested|si)\b/;

export function replyKind(content: string): ReplyKind {
  const t = norm(content || "");
  if (!t) return "reply";
  if (STOP_WORDS.has(t) || STOP_PHRASES.some((re) => re.test(t))) return "stop";
  if (YES.test(t)) return "yes";
  return "reply";
}

/** Our storm-alert texts all start with this (lib/stormText.ts textBody). */
export const ALERT_PREFIX = "PowerEdge alert:";

/** "hail warning (up to 1.75 in)" out of the alert text we sent, if it was one. */
export function alertWhat(outgoing: string | null | undefined): string | null {
  if (!outgoing || !outgoing.startsWith(ALERT_PREFIX)) return null;
  const rest = outgoing.slice(ALERT_PREFIX.length).trim();
  const cut = rest.indexOf(" for your street");
  return cut > 0 ? rest.slice(0, cut) : "storm warning";
}

const quote = (t: string) => `“${(t || "").trim().replace(/\s+/g, " ").slice(0, 300)}”`;

/**
 * The portal line for one or more texts from the same person. followUp is for
 * texts added to a lead that already says what they were answering.
 */
export function replySummary(texts: string[], alert: string | null, followUp = false): string {
  const said = texts.map(quote).join(", then ");
  if (followUp) return `Then texted ${said}.`;
  return alert ? `Replied ${said} to our storm alert (${alert}).` : `Texted ${said}.`;
}
