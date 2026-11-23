/**
 * The storm-alert text and when it may go out. Pure functions, no I/O, so they
 * can be checked on their own.
 */

/** CallRail's send endpoint rejects anything longer. */
export const TEXT_MAX = 140;

type TextWarning = {
  phenomena: "SV" | "TO";
  expires_at: string;
  hail_in: number | null;
  wind_mph: number | null;
};

const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/Chicago" });

/**
 * The text a homeowner gets: who we are, what the warning is, the offer, and
 * how to stop. Replies land in the CallRail inbox on the same number, so
 * "Reply YES" reaches a person.
 */
export function textBody(w: TextWarning): string {
  const until = `until ${fmtTime(w.expires_at)}`;
  const tail = "Free roof check tomorrow? Reply YES. Reply STOP to opt out.";
  const build = (what: string) => `PowerEdge alert: ${what} for your street ${until}. ${tail}`;
  if (w.phenomena === "TO") {
    return `PowerEdge alert: tornado warning for your street ${until}. Stay safe. ${tail}`;
  }
  const detailed = w.hail_in
    ? build(`hail warning (up to ${w.hail_in.toFixed(2)} in)`)
    : w.wind_mph
      ? build(`storm warning (wind to ${w.wind_mph} mph)`)
      : build("severe storm warning");
  if (detailed.length <= TEXT_MAX) return detailed;
  return build(w.hail_in ? "hail warning" : "storm warning");
}

/**
 * Texas telephone-solicitation hours: 9am to 9pm Monday to Saturday, noon to
 * 9pm Sunday, Central time. The alert offers a roof check, so it is treated as
 * a solicitation and held to these hours. Outside them the homeowner still gets
 * the email. Counsel can widen this for a warning-only text with no offer.
 */
export function textingHoursOpen(now: Date = new Date()): boolean {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago", weekday: "short", hour: "numeric", hourCycle: "h23",
  }).formatToParts(now);
  const day = parts.find((p) => p.type === "weekday")?.value ?? "";
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const opens = day === "Sun" ? 12 : 9;
  return hour >= opens && hour < 21;
}
