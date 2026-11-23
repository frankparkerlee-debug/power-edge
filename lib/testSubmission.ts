import { NextResponse } from "next/server";
import { site } from "@/lib/site";

/**
 * Test entries stay off the live site.
 *
 * Bookings named "TEST - Control Station" took real inspection windows on the
 * live schedule, became jobs, were assigned to a closer and sent him reminders
 * (Nov 17-19, 2026). The live site now refuses anything that is plainly a test
 * and says so, so whoever is testing knows to use a local copy or staging.
 * Only the live hostnames refuse; localhost and staging accept test entries.
 *
 * Narrow on purpose: "test" as a whole word in the name, a test mailbox or a
 * test-only domain, or a phone in 555-0100..0199 (reserved for fiction). A
 * homeowner does not trip these.
 */
const LIVE_HOSTS = new Set(["poweredgetx.com", "www.poweredgetx.com", "app.poweredgetx.com"]);
const TEST_DOMAINS = ["ideaworx.co", "example.com", "example.org", "example.net", "test.com"];

export function looksLikeTest(f: { name?: string; email?: string; phone?: string }): boolean {
  const name = (f.name || "").toLowerCase();
  const email = (f.email || "").trim().toLowerCase();
  const [local = "", domain = ""] = email.split("@");
  const digits = (f.phone || "").replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
  if (/\btest\b/.test(name)) return true;
  if (/^test([+._-]|$)/.test(local)) return true;
  if (TEST_DOMAINS.includes(domain) || domain.endsWith(".test") || domain.endsWith(".invalid")) return true;
  if (/^\d{3}55501\d{2}$/.test(digits)) return true;
  return false;
}

/** A 422 response when this is a test entry on the live site, otherwise null. */
export function refuseTestOnLive(
  req: Request,
  f: { name?: string; email?: string; phone?: string },
  form: string,
): NextResponse | null {
  const host = (req.headers.get("host") || "").toLowerCase();
  if (!LIVE_HOSTS.has(host) || !looksLikeTest(f)) return null;
  console.warn(JSON.stringify({ event: "test_entry_refused", form, host }));
  return NextResponse.json(
    {
      ok: false,
      code: "test",
      error: `This looks like a test entry, so it wasn't saved. Test on a local copy or staging, not the live site. Real customer? Call ${site.phone}.`,
    },
    { status: 422 },
  );
}
