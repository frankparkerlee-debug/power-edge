// The lead filter, checked against what actually arrived. Every solicitation
// below is a real submission from November and December 2026 (names kept,
// contact details changed to the same shape). Every homeowner case is the
// kind of message the filter must never hold back. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { scoreLead, SPAM_THRESHOLD } from "./spam.ts";

const spam = (lead, label) => {
  const v = scoreLead(lead);
  assert.equal(v.tier, "spam", `${label} should be spam, scored ${v.score}: ${v.reasons.join("; ")}`);
  assert.ok(v.score >= SPAM_THRESHOLD);
};
const clean = (lead, label) => {
  const v = scoreLead(lead);
  assert.equal(v.tier, "clean", `${label} should be clean, scored ${v.score}: ${v.reasons.join("; ")}`);
};
const notSpam = (lead, label) => {
  const v = scoreLead(lead);
  assert.notEqual(v.tier, "spam", `${label} must not be spam, scored ${v.score}: ${v.reasons.join("; ")}`);
  return v;
};

test("the family-office electrician pitches are spam", () => {
  spam({ name: "George Parker", phone: "(845) 555-0142", email: "george.k.parker@team.fresnounion.co", address: "228 Park Ave S", service: "Roofing",
    message: "Hey, do you guys still do panel upgrades?\n\nMy partners and I are interested in backing electricians and think this could be a very interesting conversation.\n\nWho's the right person to talk to about it" }, "George");
  spam({ name: "Barbara Williams", phone: "(845) 555-0177", email: "barbara.williams2@team.mobileatelier.co", address: "228 Park Ave S", service: "Roofing",
    message: "Hi,\n\nMy family office is looking for one electrician to partner with this year, and you came up because you do panel upgrades.\n\nNot a pitch, just seeing if it's worth a conversation. Who's the right person?" }, "Barbara");
  spam({ name: "Patricia Kelly", phone: "(845) 555-0163", email: "patricia.kelly@team.quailmews.co", address: "228 Park Ave S", service: "Roofing",
    message: "Hey, do you guys still do panel upgrades?\n\nMy partner thought of a good idea where we might have a lot of synergy. There is a private group that is opening up some of their regulations to help with something like this." }, "Patricia");
});

test("RFQ bait, review removal, lead sellers and bid bait are spam", () => {
  spam({ name: "Jennifer Scheller", phone: "+1 508 555 0199", email: "jscheller@d-macindusttries.com", address: "6933 Gateway Ct", service: "Roofing",
    message: "Hello,\n\nI’m Jennifer Scheller, from DMAC Industries, Inc. We are currently preparing for an upcoming project and would like to request a quote based on the attached RFQ.\n\nPlease include your pricing, lead time and payment terms. " + "x".repeat(260) }, "RFQ");
  spam({ name: "Alex Mercer", phone: "(469) 555-0101", email: "ojoja.com@gmail.com", address: "400 N Ervay St, Dallas, TX", service: "Roofing",
    message: "You can now request the removal of 1-star or negative reviews from your Google business listing if they are fake, misleading, or posted by competitors with the intention of damaging your business's reputation." }, "review removal");
  spam({ name: "Sam Holloway", phone: "+18135550133", email: "sam@wasdalegrowth.pro", service: "Other",
    message: "Hi, is PowerEdge Texas taking on new jobs at the moment? We help home service companies win more local jobs from Google and AI search, but I wanted to check you have room before saying more. Thanks, Sam" }, "agency");
  spam({ name: "Lucas Moreau", phone: "14235550188", email: "lucas.moreau@agilitetrading.com", zip: "75149", address: "Belmont Street, Mesquite, Texas 75149", service: "Roofing",
    message: "Hello, we are reviewing a roof replacement and new curb/flashing scope for a commercial renovation. Roof plan excerpts, existing-condition photographs and equipment curb details are available. Would your company be able to price it?" }, "bid bait");
  spam({ name: "Diana", phone: "(213) 555-0144", email: "diana@gmail.com", service: "Roofing",
    message: "Diana here from Anchor Leads. I can get you 3+ exclusive leads daily. Interested?" }, "lead seller");
});

test("homeowners stay clean", () => {
  clean({ name: "Maria Delgado", phone: "(214) 555-0123", email: "maria.delgado@gmail.com", address: "4512 Live Oak St, Dallas, TX 75204", zip: "75204", service: "Free roof inspection", message: "Roof replacement estimate" }, "free-inspection form");
  clean({ name: "Tom Nguyen", phone: "469-555-0150", service: "Roofing" }, "hero lean form, no email or message");
  clean({ name: "Priya Raman", phone: "(312) 555-0108", email: "priya.r@yahoo.com", service: "Roofing",
    message: "We had hail in Frisco last week and I can see dents on the gutters. Can someone come look at the roof?" }, "transplant with a Chicago cell who names the city");
  clean({ name: "Dale Whitcomb", phone: "817-555-0194", email: "dwhitcomb@outlook.com", address: "2208 Rolling Hills Dr, Fort Worth, TX 76108", zip: "76108", service: "Roofing",
    message: "Do you still do panel upgrades? Our breaker keeps tripping. Also missing shingles after the storm." }, "homeowner asking about a panel upgrade");
  clean({ name: "Carla Mendes", phone: "(972) 555-0161", email: "carla@abcproperties.com", address: "2200 E Abram St, Arlington, TX 76010", zip: "76010", service: "Commercial",
    message: "We manage a 40-unit complex in Arlington and need a bid on a TPO roof replacement. When can someone come out?" }, "property manager on a work address");
});

test("a grazed homeowner is suspect, never spam", () => {
  const v = notSpam({ name: "Luis Ortega", phone: "(305) 555-0177", email: "luis.ortega@gmail.com", service: "Roofing", message: "leak over the garage" }, "Miami cell, no address, no city");
  assert.equal(v.tier, "suspect");
  const long = notSpam({ name: "Janet Pruitt", phone: "(940) 555-0122", email: "janetp@gmail.com", address: "1104 Oak Hollow Ln, Denton, TX 76205", zip: "76205", service: "Roofing",
    message: "We bought this house in 2019 and the inspector said the roof had maybe five years left. " + "After the April storm we noticed granules in the gutters and a stain on the ceiling in the back bedroom. ".repeat(4) + "My husband went up and saw a few lifted shingles. We have not filed anything yet and are not sure whether to." }, "long story from a homeowner");
  assert.equal(long.tier, "suspect");
});
