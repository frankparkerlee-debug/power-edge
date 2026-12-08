/**
 * Scoring inbound leads, because almost none of them are homeowners.
 *
 * Of the last thirty leads on this site, two were real. The rest were B2B
 * solicitation: virtual assistant agencies, estimating services, business
 * brokers, lending, SEO and review sellers. Several had already become jobs
 * in the CRM, so the pipeline was mostly strangers selling us things.
 *
 * Two rules shape this:
 *
 * Nothing is deleted and nothing is silently dropped. An earlier spam guard
 * here rejected real people and returned ok:true, so a homeowner got a thank
 * you and we got nothing. Scored leads are kept, flagged, and visible in the
 * admin under a filter. The only things suppressed are the notification email
 * and the CRM job.
 *
 * It scores rather than matches. One signal is a hint; several together are a
 * decision. A real homeowner trips at most one of these by accident.
 */

export type LeadTier = "clean" | "suspect" | "spam";
export type SpamVerdict = { score: number; reasons: string[]; spam: boolean; tier: LeadTier };

/** At or above this, it does not reach the pipeline. */
export const SPAM_THRESHOLD = 5;

/**
 * Three tiers, not two. Spam gets no email, no job and no nurture. Clean (a
 * score of exactly 0) gets all three. Anything in between is "suspect": the
 * office is emailed with the reasons so a real homeowner is never missed, but
 * nothing automatic happens until a person has looked. In the first week of
 * December four solicitations scored 0 to 3, became the only four jobs in the
 * CRM and each received seven follow-up emails.
 */
export function leadTier(score: number): LeadTier {
  if (score >= SPAM_THRESHOLD) return "spam";
  return score > 0 ? "suspect" : "clean";
}

/**
 * Phrases that belong to someone pitching a business, not to someone whose
 * roof is leaking. Taken from the actual messages received.
 */
const PITCH = [
  "tried emailing you",
  "pass this to the owner",
  "pass this along to the owner",
  "selling your business",
  "sell your business",
  "business broker",
  "virtual assistant",
  "vetted va",
  "we provide",
  "we offer",
  "we help businesses",
  "we help small",
  "our team can",
  "quantity takeoff",
  "takeoffs",
  "estimating",
  "free proposal",
  "bid confidently",
  "more customers from google",
  "free reviews",
  "rank your",
  "seo",
  "website design",
  "web design",
  "lead generation",
  "we generate",
  "per month",
  "funding",
  "capital for your",
  "business loan",
  "merchant cash",
  "isn't a customer service request",
  "is not a customer service request",
  "partnership opportunity",
  "collaborate with your",
  "interested in purchasing your products",
  "requesting electricians",
  "planning a commercial project",
  /*
   * December 2026. "Investors" who want to back electricians (three in one
   * week, one 845 number, one Park Avenue address, three team.*.co
   * mailboxes), review-removal sellers, lead sellers, and RFQ bait. All of it
   * aimed at the old electrical identity, none of it attached to a roof.
   */
  "family office",
  "backing electricians",
  "interested in backing",
  "my partners and i",
  "not a pitch",
  "worth a conversation",
  "right person to talk to",
  "right person to speak",
  "synergy",
  "private group",
  "negative reviews",
  "1-star",
  "one-star review",
  "review removal",
  "remove reviews",
  "attached rfq",
  "rfq",
  "request for quotation",
  "please include your pricing",
  "exclusive leads",
  "pay per lead",
  "pay-per-lead",
  // Website sellers dressed as a question (Nov 2026).
  "new website",
  "your website",
  "free preview",
  "your visitors",
  /*
   * Procurement fraud. The pattern is a purchase order from a spoofed
   * institution for equipment we do not sell, on net terms, so the goods ship
   * before anyone notices the invoice will never be paid. The one we received
   * claimed to be Texas A&M from the domain tamuedu.net, which is not tamu.edu,
   * and ordered vibration testers from a roofing company. A homeowner does not
   * write any of these phrases.
   */
  "purchasing manager",
  "director of purchasing",
  "net terms",
  "net 30",
  "purchase these items",
  "kindly calculate",
  "quote will expire",
  "proforma invoice",
];

/** Senders that exist to send this. Grows as new ones turn up. */
const VENDOR_DOMAINS = [
  "vettedvas.com",
  "vas4hire.com",
  "businessbrokersleads.com",
  "withintrolab.com",
  "engelsbergpartners.com",
  "getneonlab.com",
  "heylending.com",
  "theflowtic.com",
  "the108grp.com",
  "luminarlink.com",
  "vulcansmachinery.com",
  "bordlerstates.com",
  "missioncontrolagents.com",
  "thornfieldgrowth.com",
  "sitehypedesigns.com",
  "integribridge.com",
  "businesscoachvas.com",
  "wasdalegrowth.pro",
  "agilitetrading.com",
  "d-macindusttries.com",
];

/** Area codes assigned to Texas. */
const TEXAS_AREA_CODES = new Set([
  "210", "214", "254", "281", "325", "346", "361", "409", "430", "432", "469", "512", "682", "713",
  "726", "737", "806", "817", "830", "832", "903", "915", "936", "940", "945", "956", "972", "979",
]);

/**
 * Any sign the roof is in Texas: the state, or a North Texas city, in the
 * address or the message. Used only to excuse signals, never to add them, so
 * a stray match ("Allen said...") can only make the filter more lenient.
 */
const TEXAS_PLACE =
  /\b(tx|texas|dallas|fort worth|plano|frisco|mckinney|arlington|irving|denton|garland|richardson|carrollton|allen|grand prairie|flower mound|mansfield|rockwall|mesquite|lewisville|southlake|keller|waxahachie|weatherford|burleson|cleburne|wylie|rowlett|prosper|celina|little elm|the colony|euless|bedford|hurst|grapevine|coppell|north richland hills|haltom city|desoto|duncanville|cedar hill|lancaster|forney|terrell|greenville|midlothian|ennis|azle|aledo|granbury|decatur|sherman|denison|red oak|sachse|murphy|anna|melissa|princeton|royse city|fate|heath|kaufman|corsicana|stephenville|mineral wells)\b/i;

/*
 * Words that name an agency, not a household. Checked against the sender's
 * domain (work mail only) and the mailbox name. Mission Control
 * (outreach@...agents.com), Thornfield Growth, SiteHype Designs and a
 * "domains.pro" gmail all got past the phrase list with short, plausible
 * messages or none at all.
 */
const AGENCY_WORDS = /(design|growth|agent|agency|marketing|media|digital|seo|leads|outreach|studio|creative|domains|webdev|website)/;
const ROLE_MAILBOX = ["outreach", "partners", "partner", "marketing", "growth", "bizdev"];

const FREE_MAIL = ["gmail.com", "yahoo.com", "hotmail.com", "outlook.com", "aol.com", "icloud.com"];

/** Texas ZIPs are 75000-79999 plus the 885xx block. */
function zipLooksTexan(zip: string) {
  const z = (zip.match(/\d{5}/) || [])[0];
  if (!z) return null; // no opinion
  const n = Number(z);
  return (n >= 75000 && n <= 79999) || (n >= 88500 && n <= 88599);
}

export function scoreLead(lead: {
  name?: string;
  email?: string;
  phone?: string;
  zip?: string;
  address?: string;
  message?: string;
  service?: string;
}): SpamVerdict {
  const name = (lead.name || "").trim();
  const email = (lead.email || "").trim().toLowerCase();
  const message = (lead.message || "").trim();
  const domain = email.includes("@") ? email.split("@")[1] : "";
  const hay = `${name} ${message}`.toLowerCase();

  let score = 0;
  const reasons: string[] = [];
  const hit = (n: number, why: string) => {
    score += n;
    reasons.push(why);
  };

  // A sales pitch in the body is the single clearest signal.
  const phrase = PITCH.find((p) => hay.includes(p));
  if (phrase) hit(5, `pitch language ("${phrase}")`);

  if (VENDOR_DOMAINS.includes(domain)) hit(5, `known solicitation domain (${domain})`);

  // Someone pasted their whole pitch into the name box.
  if (name.length > 60) hit(5, "the name field contains a paragraph");

  // Homeowners do not decorate a roof enquiry.
  if (/[\u{1F300}-\u{1FAFF}\u{2700}-\u{27BF}]/u.test(`${name} ${message}`)) {
    hit(4, "emoji in the name or message");
  }

  /*
   * The sender is in the trade, selling to the trade. "estimator" or
   * "estimating" in a mailbox is not something a homeowner has.
   */
  if (/estimat/i.test(email)) hit(4, "estimating service address");

  /*
   * A phone number with a country code that is not ours. Every one of these
   * so far has been an overseas marketing agency. A DFW homeowner does not
   * write their number as +880.
   */
  const rawPhone = (lead.phone || "").trim();
  const allDigits = rawPhone.replace(/\D/g, "");
  // "+1 972..." is a US number. Only a "+" that is not followed by a
  // complete 1 + ten-digit number is foreign.
  if (rawPhone.startsWith("+") && !allDigits.startsWith("1")) hit(4, "non-US phone country code");

  // US area codes never start with 0 or 1, so "133-032-1414" is not a phone,
  // and "+1" followed by anything but ten digits is not one either.
  const ten = allDigits.length === 11 && allDigits.startsWith("1") ? allDigits.slice(1) : allDigits;
  const plusOneWrongLength = rawPhone.startsWith("+") && allDigits.startsWith("1") && allDigits.length !== 11;
  if (plusOneWrongLength || (ten.length === 10 && /^[01]/.test(ten))) {
    hit(3, "phone is not a valid US number");
  }

  // Keyboard mash: five consonants in a row inside one word ("svdscac").
  // Checked per word; real surnames top out around three or four.
  if (name.toLowerCase().split(/\s+/).some((w) => /[bcdfghjklmnpqrstvwxz]{5,}/.test(w))) {
    hit(3, "the name looks like keyboard mash");
  }

  // Agency senders.
  const local = email.includes("@") ? email.split("@")[0] : "";
  const workDomain = !!domain && !FREE_MAIL.includes(domain);
  const domainName = domain.split(".").slice(0, -1).join(".");
  if (workDomain && AGENCY_WORDS.test(domainName)) hit(3, `agency-style domain (${domain})`);
  if (ROLE_MAILBOX.includes(local) || (!workDomain && AGENCY_WORDS.test(local))) {
    hit(3, `agency-style mailbox (${local}@)`);
  }

  // Work mail, and nothing about where the roof is. Homeowners say where.
  if (workDomain && !(lead.address || "").trim() && !(lead.zip || "").trim()) {
    hit(2, "work email with no property location");
  }

  // A name that is really a login.
  if (/^[a-z]+\.[a-z]+$/.test(name.toLowerCase()) && !name.includes(" ")) {
    hit(2, "the name is an email handle");
  }

  // Out of area. Only counts when they told us where they are.
  const texan = zipLooksTexan(lead.zip || lead.address || "");
  if (texan === false) hit(3, "ZIP is outside Texas");

  /*
   * A role subdomain on a work address: team.fresnounion.co,
   * team.mobileatelier.co, team.quailmews.co. Households do not have one.
   */
  if (workDomain && /^(team|sales|outreach|partners|bizdev|hello)\.[^.]+\.[a-z]+$/.test(domain)) {
    hit(3, `role subdomain (${domain})`);
  }

  /*
   * An out-of-state number and nothing anywhere that says Texas. Plenty of
   * DFW homeowners keep the cell number they moved here with, which is why
   * this is worth 2 and is excused by any Texas ZIP, "TX", or North Texas
   * city in the address or the message.
   */
  const texasEvidence =
    texan === true || TEXAS_PLACE.test(`${lead.address || ""} ${lead.zip || ""} ${message}`);
  const areaCode = ten.length === 10 ? ten.slice(0, 3) : "";
  if (areaCode && !TEXAS_AREA_CODES.has(areaCode) && !texasEvidence) {
    hit(2, `out-of-state area code (${areaCode}) and no Texas location`);
  }

  /*
   * "Belmont Street, Mesquite, Texas 75149" is a street, not a house. Bid
   * bait names a street and a city because the sender has never been there.
   * Worth 2: some people type a cross street and fix it on the phone.
   */
  const addrLine = (lead.address || "").trim();
  if (addrLine && !/\d/.test(addrLine.split(",")[0])) hit(2, "address has no house number");

  // Commercial bid bait: the vocabulary of a spoofed procurement office.
  if (/\b(plan excerpts|existing-condition photographs|equipment curb|bid package|bid documents|scope of work is attached)\b/i.test(message)) {
    hit(3, "commercial bid-bait phrasing");
  }

  // Addressing the company as a business rather than asking about a roof.
  if (/\byour (business|company|firm)\b/i.test(message)) hit(3, "addresses us as a business");

  // Long body with a link in it.
  if (message.length > 400) hit(2, "unusually long message");
  if (/https?:\/\//i.test(message) && message.length > 120) hit(2, "contains a link");

  /*
   * The quiet pattern: a free mailbox, no message at all, and a phone written
   * with a leading country code. On its own this is weak, which is why it is
   * worth 2 and not 5. A real homeowner who leaves the message blank scores 2
   * and still comes through.
   */
  const phoneDigits = (lead.phone || "").replace(/\D/g, "");
  if (
    FREE_MAIL.includes(domain) &&
    !message &&
    phoneDigits.length === 11 &&
    phoneDigits.startsWith("1")
  ) {
    hit(2, "no message, free mailbox, country-coded number");
  }

  return { score, reasons, spam: score >= SPAM_THRESHOLD, tier: leadTier(score) };
}
