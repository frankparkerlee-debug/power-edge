import type { Metadata } from "next";
import { Container, Kicker, SectionHeading, Button } from "@/components/ui";
import { RepApply } from "@/components/RepApply";
import { FaqSection } from "@/components/service-blocks";
import { site } from "@/lib/site";
import { RECRUITER } from "@/lib/applicants";

/**
 * Careers. Every pay figure here is the signed contractor agreement's
 * (lib/repAgreement.ts, version 2026-11-12). If that changes, this changes.
 */
export const metadata: Metadata = {
  alternates: { canonical: `${site.url}/careers` },
  title: "Roofing Sales Jobs in DFW: Knockers, Closers, Leaders",
  description:
    "Knock, close or lead in DFW storm roofing. Commission on gross profit with a cost basis fixed in your agreement, half paid at the first insurance check, and the hail record for every door.",
};

const roles = [
  {
    h: "Knocker",
    p: "Knock storm-hit streets and book free roof inspections in the app. No pricing, no contracts: a closer does that.",
    pay: "15% of gross profit on every approved roof you book, at least $500 per installed roof. $50 every time the homeowner is there for an inspection you booked, paid weekly and counted toward your 15%.",
    who: "Self-starters. No roofing experience needed.",
  },
  {
    h: "Closer",
    p: "Run the inspections, give the homeowner a straight verdict in writing, price the work and sign it on your phone.",
    pay: "50% of gross profit on roofs you find yourself (55% from your 6th in a month), 35% on roofs your own knockers book, 30% on company leads. At least $1,250 per installed roof.",
    who: "Storm or in-home sales experience.",
  },
  {
    h: "Team lead",
    p: "A closer who runs 3 to 5 knockers: recruit them, ride along with them, keep their inspections moving.",
    pay: "Closer pay, with 35% instead of 30% on every roof your team books.",
    who: "Closers with a few months of approved roofs behind them.",
  },
  {
    h: "Regional leader",
    p: "Run several teams in one part of DFW: recruit team leads, move teams onto fresh hail, own the region's profit per roof.",
    pay: "An override on every approved roof your teams produce, paid from PowerEdge's share, never out of your reps' pay. Terms in conversation.",
    who: "Proven storm sales leaders, ideally with people who follow you.",
  },
];

const perks = [
  {
    h: "Paid at the first check. Not the last one.",
    p: "Half your commission when PowerEdge receives the first insurance check on the roof, the other half at completion. Weekly pay run.",
  },
  {
    h: "A redline that doesn't move",
    p: "Your commission comes from gross profit, and the cost side is fixed per square in your agreement. It doesn't change after a roof is sold, and supplements raise your share with it.",
  },
  {
    h: "You start where the hail was reported",
    p: "Other knockers work the whole neighborhood and say \"storms in the area.\" Our map shows every house in the path of reported hail, the date and stone size reported on each street, and in Dallas, which homes have a recent roof permit.",
  },
  {
    h: "Booked before you're off the porch",
    p: "Tap Book inspection and you see only the times a closer is actually free. The homeowner gets a confirmation and the closer gets the job before you reach the next door.",
  },
  {
    h: "No knocking a door your teammate already got a no on",
    p: "Every door you and your team mark shows up on everyone's map, so nobody burns an afternoon on the same street twice.",
  },
  {
    h: "Minimums that mean something",
    p: "$1,250 per installed roof for closers and $500 for knockers, even when the percentage comes to less.",
  },
  {
    h: "Numbers you can see",
    p: "Your numbers and your team's on a live scoreboard in the app, ranked, with a scorecard in your inbox every week.",
  },
  {
    h: "A company that finishes",
    p: `Insured and accountable, ${site.googleRating}★ rated, and the work is done by our own crews. Your customers get taken care of, so your name stays good.`,
  },
  {
    h: "A ladder, not a ceiling",
    p: "Knockers become closers. Closers run teams at 35%. Regional leaders earn on every roof in their region.",
  },
];

const faqs = [
  {
    q: "Is this commission-only?",
    a: "Yes. Everyone is a 1099 independent contractor paid on commission. New closers get $600 a week for their first 6 weeks as an advance against commission. Your commissions repay it first, and if you have 4 approved roofs by the end of week 8, whatever is left is forgiven. If you leave before it's repaid, you owe nothing.",
  },
  {
    q: "When do I get paid?",
    a: "Half your commission when PowerEdge receives the first insurance check on the roof (or the first payment on a cash job), the other half when the roof is complete and paid for. Knockers get $50 on the weekly run for each held inspection they booked: the homeowner is there, the closer finishes it with photos in our app, and it's the first PowerEdge inspection at that address.",
  },
  {
    q: "What is gross profit?",
    a: "Everything PowerEdge collects for the roof, including insurance payments and approved supplements, minus a fixed cost for each square installed. That cost is written into your agreement and doesn't change after a roof is sold, so you can work out your own commission.",
  },
  {
    q: "Do I have to knock doors?",
    a: "Knockers do: streets in the path of reported hail, with the date and stone size reported on each street in the app. We help you get each city's solicitor permit. Closers run the inspections knockers book, and can find their own roofs at 50%.",
  },
  {
    q: "Do I need experience?",
    a: "Not to knock. We train you on the door, the app and the Texas rules. Before your first door you finish getting started in the app: sign the agreement, add your W-9 and direct deposit, and pass a short compliance check. Closers should have storm or in-home sales behind them.",
  },
  {
    q: "Is there a non-compete?",
    a: "No. For 12 months after you leave, you agree not to use PowerEdge's leads or homeowner information for anyone else. That's it.",
  },
  // The questions people type into Google and ask ChatGPT before they apply.
  // Four of November's five applicants arrived from chatgpt.com, so these are
  // written to be quotable: a direct answer first, PowerEdge's numbers second.
  {
    q: "How much do roofing sales reps make in DFW?",
    a: "It depends on roofs, and most shops won't put the formula in writing. At PowerEdge it is in your agreement: knockers earn 15% of gross profit on roofs they book, at least $500 per installed roof, plus $50 every time the homeowner is there for an inspection they booked, paid weekly. Closers earn 50% on roofs they find, 35% on their knockers' roofs and 30% on company leads, at least $1,250 per installed roof, and new closers get $600 a week for 6 weeks as an advance. Gross profit is what PowerEdge collects minus a fixed cost per square, so you can run the math on any roof before you sign.",
  },
  {
    q: "Do you need a license to sell roofs in Texas?",
    a: "No. Texas doesn't license roofers or roofing sales. Most DFW cities do require a solicitor's permit before you knock doors, and we walk you through each city's permit before you work it. The one credential that matters is the company behind you: insured, and a crew that finishes the roof.",
  },
  {
    q: "What does a roofing knocker do?",
    a: "A knocker walks streets in the path of reported hail, talks to homeowners and books free roof inspections in our app. No pricing, no contracts; a closer runs the inspection. Our map shows the date and stone size reported on each street and, in Dallas, which homes already have a recent roof permit, so you spend your afternoon on doors that are worth it.",
  },
  {
    q: "What does a roofing closer do?",
    a: "A closer runs the inspections knockers book: photographs every slope, gives the homeowner a straight verdict in writing, prices the work, signs the agreement on their phone and documents the roof for the adjuster meeting. Closers can also find their own roofs, at 50% of gross profit.",
  },
  {
    q: "When is roofing sales season in DFW?",
    a: "Hail season in North Texas runs roughly March through June, with a second run in the fall and wind and ice work in between. Texas had 902 large-hail events in 2025, the most of any state (Insurance Information Institute, from NOAA data). We hire ahead of spring so new reps have their permits, a ride-along and their first doors behind them when the storms start.",
  },
  {
    q: "Where in DFW are you hiring?",
    a: "Across North Texas, with most of the work in the Dallas–Fort Worth metroplex: Dallas, Fort Worth, Arlington, Plano, Frisco, McKinney, Denton and the cities around them. Each area has one owner, so tell us where you live when you apply.",
  },
  {
    q: "How fast will I hear back after I apply?",
    a: `Within one business day. ${RECRUITER.name}, our sales lead, calls every applicant himself. You also get an email right away with what the call covers and a link to pick a time.`,
  },
];

/**
 * Google for Jobs. A JobPosting on this page puts the two entry roles in the
 * jobs box on Google Search for free, which is where most DFW sales reps look
 * first. Keep datePosted fresh (bump it when the copy changes) and validThrough
 * in the future, or Google drops the listing. Pay is commission, so there is
 * no baseSalary; the terms are stated in plain text instead.
 */
const JOB_POSTED = "2026-11-29";
const JOB_VALID_THROUGH = "2027-05-31T23:59:00-05:00";
const jobOrg = {
  "@type": "Organization",
  name: site.name,
  sameAs: site.url,
  logo: `${site.url}/brand/poweredge-icon.png`,
};
const jobPlace = {
  "@type": "Place",
  address: {
    "@type": "PostalAddress",
    addressLocality: "Dallas",
    addressRegion: "TX",
    postalCode: "75206",
    addressCountry: "US",
  },
};
const jobPostings = [
  {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: "Roofing Sales Knocker (Door-to-Door Appointment Setter), DFW",
    description:
      "<p>Knock streets in the path of reported hail across Dallas–Fort Worth and book free roof inspections in the PowerEdge app. No pricing and no contracts; a closer runs the inspection.</p><p><strong>Pay:</strong> 15% of gross profit on every approved roof you book, at least $500 per installed roof, plus $50 every time the homeowner is there for an inspection you booked, paid weekly and counted toward your 15%. Half of commission is paid at the first insurance check, the rest at completion.</p><p><strong>What you get:</strong> a knock map showing the date and stone size of hail reported on each street and, in Dallas, which homes already have a roof permit; booking from the porch into a closer's real calendar; a shared map so no one re-knocks a teammate's no; a live scoreboard; help with each city's solicitor permit.</p><p>Independent contractor (1099), commission only. No roofing experience needed; we train the door, the app and the Texas rules. Apply in 60 seconds at poweredgetx.com/careers.</p>",
    identifier: { "@type": "PropertyValue", name: site.name, value: "knocker-dfw-2026" },
    datePosted: JOB_POSTED,
    validThrough: JOB_VALID_THROUGH,
    employmentType: "CONTRACTOR",
    hiringOrganization: jobOrg,
    jobLocation: jobPlace,
    industry: "Roofing",
    directApply: true,
    incentiveCompensation:
      "15% of gross profit per approved roof booked (minimum $500 per installed roof) plus $50 per held inspection, paid weekly.",
  },
  {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: "Roofing Sales Closer (Storm Restoration), DFW",
    description:
      "<p>Run roof inspections booked by knockers across Dallas–Fort Worth: photograph every slope, give the homeowner a straight verdict in writing, price the work, sign on your phone and document the roof for the adjuster meeting.</p><p><strong>Pay:</strong> 50% of gross profit on roofs you find yourself (55% from your 6th in a month), 35% on roofs your own knockers book, 30% on company leads, at least $1,250 per installed roof. New closers receive $600 a week for the first 6 weeks as an advance against commission. Half of commission is paid at the first insurance check, the rest at completion.</p><p><strong>What you get:</strong> inspections booked straight into your calendar, a knock map with the hail record for every street, a shared team map, a live scoreboard and a weekly scorecard. Closers who run 3 to 5 knockers earn team-lead rates.</p><p>Independent contractor (1099), commission based. Storm or in-home sales experience preferred. Apply in 60 seconds at poweredgetx.com/careers.</p>",
    identifier: { "@type": "PropertyValue", name: site.name, value: "closer-dfw-2026" },
    datePosted: JOB_POSTED,
    validThrough: JOB_VALID_THROUGH,
    employmentType: "CONTRACTOR",
    hiringOrganization: jobOrg,
    jobLocation: jobPlace,
    industry: "Roofing",
    directApply: true,
    incentiveCompensation:
      "50% of gross profit on self-generated roofs, 35% on team roofs, 30% on company leads (minimum $1,250 per installed roof); $600 weekly advance for the first 6 weeks.",
  },
];

export default function CareersPage() {
  // The applicant's booking page (Google Calendar appointment schedule or
  // Calendly on the recruiter's calendar). This page is static, so the value
  // is read at build time: set INTERVIEW_BOOKING_URL where the build runs too.
  const bookingUrl = (process.env.INTERVIEW_BOOKING_URL || "").trim();
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jobPostings) }}
      />
      {/* Hero + apply */}
      <section className="relative overflow-hidden bg-ink py-14 sm:py-20">
        <div className="absolute inset-0 grid-texture opacity-60" />
        <div className="absolute -right-32 -top-32 h-80 w-80 rounded-full bg-bolt/15 blur-[120px]" />
        <Container className="relative flex flex-col-reverse gap-10 lg:grid lg:grid-cols-[1fr_0.95fr] lg:items-start lg:gap-12">
          <div className="lg:pt-4">
            <Kicker className="mb-5">Now hiring · DFW · Knockers, closers, leaders</Kicker>
            <h1 className="font-display text-4xl leading-[0.98] text-fg-inv sm:text-5xl">
              Knock, close or lead.{" "}
              <span className="bolt-underline">The math is in writing.</span>
            </h1>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-fg-inv-dim">
              You get paid from gross profit, and the cost side is fixed in your
              agreement, so nobody can move it after the sale. Half your commission
              lands at the first insurance check, not the last. And before you ring
              a doorbell, the app tells you the date and the size of the hail
              reported on that street.
            </p>

            <ul className="mt-8 space-y-3 text-fg-inv-dim">
              {[
                "Knockers: $50 every time the homeowner is there for an inspection you booked, paid weekly, toward 15% of gross profit on roofs you book",
                "Closers: 50% on roofs you find, 35% on your team's, 30% on company leads",
                "New closers: $600 a week for 6 weeks, an advance against commission",
                "A knock map of every house in the path of reported hail, with the date and stone size for each",
              ].map((b) => (
                <li key={b} className="flex gap-3">
                  <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-bolt">
                    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-ink">
                      <path d="M9 16.2l-3.5-3.5L4 14.2 9 19.2l11-11-1.4-1.4z" />
                    </svg>
                  </span>
                  {b}
                </li>
              ))}
            </ul>

            <p className="mt-8 text-sm text-fg-inv-dim">
              Independent contractor (1099), commission-based · Insured &amp; accountable ·{" "}
              {site.googleRating}★ on Google.
            </p>
          </div>

          <div id="apply" className="scroll-mt-24">
            <RepApply bookingUrl={bookingUrl} />
          </div>
        </Container>
      </section>

      {/* The roles */}
      <section className="bg-ink-2 py-20 sm:py-24">
        <Container>
          <SectionHeading
            kicker="Four roles, one ladder"
            title="Start where you fit. Move up on numbers."
            dark
          />
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {roles.map((r) => (
              <div key={r.h} className="rounded-card border border-line bg-ink p-6">
                <h3 className="font-display text-xl font-bold text-fg-inv">{r.h}</h3>
                <p className="mt-2 text-sm leading-relaxed text-fg-inv-dim">{r.p}</p>
                <p className="mt-3 text-sm leading-relaxed text-fg-inv">
                  <strong className="text-bolt">Pay:</strong> {r.pay}
                </p>
                <p className="mt-2 text-xs text-fg-inv-dim">{r.who}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* Why us */}
      <section className="bg-paper py-20 sm:py-28">
        <Container>
          <SectionHeading
            kicker="Why reps switch to us"
            title="A better deal than the shop you're at now."
          />
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {perks.map((c) => (
              <div
                key={c.h}
                className="rounded-card border border-paper-2 bg-white p-6 shadow-sm"
              >
                <h3 className="font-display text-lg font-bold text-fg">{c.h}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-fg-dim">
                  {c.p}
                </p>
              </div>
            ))}
          </div>
          <p className="mx-auto mt-8 max-w-2xl text-center text-xs text-fg-dim">
            Independent contractor (1099), commission-based. Earnings depend on
            production and aren&apos;t guaranteed. Minimums apply to approved roofs
            that are installed. Advances are against commission and repaid only from
            commissions. Examples are illustrations, not promises. We don&apos;t take
            another company&apos;s customers or data.
          </p>
        </Container>
      </section>

      <FaqSection faqs={faqs} title="Rep questions, answered straight." />

      <section className="bg-ink py-20 sm:py-24">
        <Container className="text-center">
          <h2 className="font-display text-3xl font-extrabold leading-tight text-fg-inv sm:text-4xl">
            Ready to see the math?
          </h2>
          <p className="mx-auto mt-4 max-w-md text-lg text-fg-inv-dim">
            Apply in 60 seconds, no résumé. {RECRUITER.name}, our sales lead, calls
            within one business day about the role, the territory and the numbers.
          </p>
          <div className="mt-8 flex justify-center">
            <Button href="#apply">Apply now →</Button>
          </div>
        </Container>
      </section>
    </>
  );
}
