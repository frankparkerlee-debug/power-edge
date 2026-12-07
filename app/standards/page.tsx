import type { Metadata } from "next";
import Link from "next/link";
import { Container, Kicker } from "@/components/ui";
import { PageHero, CtaBand } from "@/components/blocks";
import { FaqSection } from "@/components/service-blocks";
import { Breadcrumbs } from "@/components/Schema";
import { site } from "@/lib/site";

/**
 * The PowerEdge standard: speed, quality and honesty, stated as commitments
 * and backed only by what the site and the agreement already prove.
 *
 * Every sentence here has a source on the site (the booking page, the
 * agreement, the About page, the guides). Nothing is a response-time number,
 * a certification, an award or a review claim: Texas does not license
 * roofers, we hold no manufacturer certification, and we do not measure
 * arrival times, so none of those appear. When Parker commits to a window
 * PowerEdge keeps, it goes in the "speed" section with the date it started.
 */
export const metadata: Metadata = {
  title: "The PowerEdge Standard: Speed, Quality and Honesty, in Writing",
  description:
    "What PowerEdge commits to on every Dallas–Fort Worth roof: a free inspection you book online with a two-hour window, our own crews with a written scope and a workmanship guarantee, and an honest verdict in writing, including \"your roof is fine\".",
  alternates: { canonical: `${site.url}/standards` },
};

const pm = site.team.find((t) => t.role.toLowerCase().includes("roofing"));
const lead = site.team.find((t) => t.role.toLowerCase().includes("crew lead"));

const pillars = [
  {
    id: "speed",
    kicker: "Speed",
    h: "How fast does PowerEdge get to your roof?",
    answer:
      "You pick a two-hour arrival window online and the inspection is on our board the second you book, with no phone tag. Most inspections take 30 to 45 minutes. We are usually out within a few days, sooner after a storm if you are on the calendar early. Replacement is done by our own crews, usually in a day or two, and scheduled within days rather than weeks, because there is no subcontractor to chase.",
    proof: [
      { t: "Pick your window and watch it land on the board.", href: "/schedule", label: "Book an inspection" },
      { t: "Get a text when a hail or tornado warning covers your address, so you know before the knocks start.", href: "/storm-alerts", label: "Storm alerts" },
      { t: "Hail report pages refresh every six hours, so a storm day has its page the day it happens.", href: "/hail-reports", label: "DFW hail reports" },
    ],
  },
  {
    id: "quality",
    kicker: "Quality",
    h: "What makes a PowerEdge roof a quality roof?",
    answer: `Our own crews, not subcontractors, with a roofing project manager who has spent 20 years in roofing and construction running every roof from inspection to final walk. GAF and Owens Corning shingles, with Class 4 impact-resistant lines quoted side by side with standard. A written scope, line by line, before work starts; soft or rotten decking replaced, not covered; a final walk with you; and a ${site.workmanshipGuarantee} in the agreement, behind ${site.liabilityCoverage} in general liability coverage.`,
    proof: [
      { t: `${pm?.name ?? "A roofing project manager"} runs the roofing side end to end; ${lead?.name ?? "the senior crew lead"} has ${lead?.cred ?? "40 years in the trades"}.`, href: "/about", label: "Who's on the truck" },
      { t: "Every part of the roof system, what it does, and what we write down before we start.", href: "/guides/what-is-a-roof-system", label: "What goes into a roof system" },
      { t: "The shingle manufacturer's standard limited warranty plus our workmanship guarantee, and what we do not offer.", href: "/guides/roof-warranty-manufacturer-vs-workmanship", label: "Roof warranties explained" },
      { t: "The guarantee and the liability coverage are clause 7 of the agreement you can read before you book.", href: "/agreement", label: "Read the agreement" },
    ],
  },
  {
    id: "honesty",
    kicker: "Honesty",
    h: "How do you know PowerEdge will be honest with you?",
    answer:
      "Every inspection ends with a written verdict, including \"your roof is fine\". If a repair is the honest fix, we quote the repair. We never waive a deductible and we are not your adjuster; both are written into the agreement you can read before you book. We say plainly that Texas does not license roofers and we do not claim a license. The price is a firm written number, and the financing terms fit in one sentence: 0% interest, PowerEdge is the lender, from $250 down.",
    proof: [
      { t: "Clauses 3 and 4: we are not your adjuster, and your deductible is yours to pay.", href: "/agreement", label: "The agreement" },
      { t: "See every National Weather Service hail report near your address first. Whether to file is always your call.", href: "/roof-claim-check", label: "Roof claim check" },
      { t: "Two plans, both 0%, from $250 down, with PowerEdge as the lender. No third-party loan.", href: "/financing", label: "Deductible financing" },
      { t: "Our service slipped at the end of last year as we grew. We say so, and what we did about it.", href: "/about", label: "About PowerEdge" },
    ],
  },
];

const notClaimed = [
  "A Texas roofing license. Texas does not license roofers, so no roofer has one.",
  "A manufacturer's enhanced system warranty. Those require a certification we do not currently hold; your shingles carry the manufacturer's standard limited warranty and we add our own workmanship guarantee in writing.",
  "Arrival-time guarantees. We publish how booking works and what inspections usually take, not a stopwatch number we have not measured.",
  `A perfect rating. Ours is ${site.googleRating} across ${site.googleReviewCount} Google reviews, and we link to all of them.`,
];

const faqs = [
  {
    q: "Will PowerEdge tell me if I don't need a new roof?",
    a: "Yes. The inspection is free and ends with a written verdict either way. If your roof is fine, that is the verdict you get. If a repair is the honest fix, we quote the repair, not a replacement you don't need.",
  },
  {
    q: "How quickly can I get a roof inspection in Dallas–Fort Worth?",
    a: "Book a two-hour arrival window online and it is on our board immediately. Most inspections happen within a few days and take 30 to 45 minutes. After a reported storm, booking early gets you the earliest window.",
  },
  {
    q: "Who actually installs my roof?",
    a: `PowerEdge's own crews, not subcontractors, with ${pm?.name ?? "a roofing project manager"} running the job from inspection to the final walk with you. Tear-off and replacement usually take a day or two on a home.`,
  },
  {
    q: "What warranty comes with a PowerEdge roof?",
    a: `Your GAF or Owens Corning shingles carry the manufacturer's standard limited warranty, and PowerEdge puts a ${site.workmanshipGuarantee} in writing in the agreement. We do not currently offer the manufacturers' enhanced system warranties.`,
  },
  {
    q: "Can PowerEdge waive my insurance deductible?",
    a: "No. Texas law bans a contractor from waiving, rebating or absorbing a deductible, and the agreement says so. What we do instead is finance it in house: 4 or 12 monthly payments at 0% interest, from $250 down, subject to approval.",
  },
];

export default function StandardsPage() {
  return (
    <>
      <Breadcrumbs trail={[{ name: "The PowerEdge standard", path: "/standards" }]} />
      <PageHero
        kicker="Our standard"
        title="Fast, done right, and honest. In writing."
        intro="Three commitments on every Dallas–Fort Worth roof, each backed by something you can read or book right now: a free inspection with a two-hour arrival window, our own crews with a written scope and a workmanship guarantee, and a verdict in writing, including when your roof is fine."
      />

      {pillars.map((p, i) => (
        <section key={p.id} id={p.id} className={i % 2 === 0 ? "bg-paper py-16 sm:py-20" : "bg-ink py-16 sm:py-20"}>
          <Container className="grid gap-10 lg:grid-cols-5">
            <div className="lg:col-span-3">
              <Kicker className="mb-3">{p.kicker}</Kicker>
              <h2 className={`font-display text-3xl font-bold leading-tight sm:text-4xl ${i % 2 === 0 ? "text-fg" : "text-fg-inv"}`}>{p.h}</h2>
              <p className={`mt-5 text-lg leading-relaxed ${i % 2 === 0 ? "text-fg-dim" : "text-fg-inv-dim"}`}>{p.answer}</p>
            </div>
            <div className="lg:col-span-2">
              <p className={`text-xs font-bold uppercase tracking-wider ${i % 2 === 0 ? "text-fg-dim" : "text-fg-inv-dim"}`}>The proof</p>
              <ul className="mt-3 space-y-4">
                {p.proof.map((x) => (
                  <li key={x.href + x.label} className={`rounded-card border p-4 ${i % 2 === 0 ? "border-paper-2 bg-white" : "border-line bg-ink-2"}`}>
                    <p className={`text-sm leading-relaxed ${i % 2 === 0 ? "text-fg" : "text-fg-inv"}`}>{x.t}</p>
                    <Link href={x.href} className={`mt-2 inline-block text-sm font-semibold hover:underline ${i % 2 === 0 ? "text-bolt-deep" : "text-bolt"}`}>
                      {x.label} →
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </Container>
        </section>
      ))}

      <section className="bg-paper-2 py-16 sm:py-20">
        <Container className="max-w-3xl">
          <Kicker className="mb-3">What we don&apos;t claim</Kicker>
          <h2 className="font-display text-3xl font-bold leading-tight text-fg">Four things you will not read on this site.</h2>
          <ul className="mt-6 space-y-3">
            {notClaimed.map((t) => (
              <li key={t} className="flex gap-3 text-fg-dim">
                <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-bolt-deep" />
                <span className="leading-relaxed">{t}</span>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-sm text-fg-dim">
            Texas doesn&apos;t license roofers, so the only things worth checking are the ones you can verify yourself.{" "}
            <Link href="/guides/is-my-roofer-licensed-in-texas" className="font-semibold text-bolt-deep underline">
              How to vet a roofer in Texas
            </Link>
          </p>
        </Container>
      </section>

      <FaqSection faqs={faqs} title="The standard, in plain answers." />

      <CtaBand
        heading="Book the inspection. Read the verdict."
        sub="Pick a two-hour window. Photos, measurements and a written verdict either way, with no obligation."
      />
    </>
  );
}
