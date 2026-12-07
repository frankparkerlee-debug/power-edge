import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { Button, Container, Kicker, SectionHeading, Stars } from "@/components/ui";
import { LeadForm } from "@/components/LeadForm";
import { Reviews } from "@/components/Reviews";
import { Gallery } from "@/components/Gallery";
import { CountUp } from "@/components/CountUp";
import { ClaimCheckInline } from "@/components/ClaimCheckInline";
import { DfwHailActivity } from "@/components/DfwHailActivity";
import { InspectionCapture } from "@/components/InspectionCapture";
import { availableSlots } from "@/lib/scheduling";
import { site } from "@/lib/site";
import { services } from "@/lib/services";
import { cities } from "@/lib/cities";

export const metadata: Metadata = {
  alternates: { canonical: site.url },
  description:
    "Storm and hail roof restoration across North Texas. Free documented inspection, 0% in-house deductible financing, and an honest verdict in writing.",
};

export const dynamic = "force-dynamic";

export default async function Home() {
  const days = await availableSlots();
  return (
    <>
      <Hero initialDays={days} />
      <TrustBar />
      <StormRestoration />
      <Wedge />
      <DfwHailActivity />
      <ClaimCheckBand />
      <FinancingBand />
      <ServicesGrid />
      <Team />
      <Gallery />
      <Reviews />
      <ServiceAreas />
      <FinalCTA />
    </>
  );
}

/* ------------------------------------------------------------ FINANCING */
/* Restored to the homepage 2026-11-09 (Parker). Decision #12 had stripped the
   financing offer and its calculator from here. The offer is back, the
   calculator is not: a band that states the terms and links out keeps the page
   light, which is what made the original version heavy.

   What changed since #12 is the offer itself. It is in house and 0% on both
   plans, so this is now a claim most of this market cannot print: everyone
   else refers you to a lender who charges you for the time. */
function FinancingBand() {
  return (
    <section className="border-y border-line bg-ink-2 py-16 sm:py-20">
      <Container className="grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr]">
        <div>
          <Kicker className="mb-5">Deductible financing · 0% · In house</Kicker>
          <h2 className="font-display text-3xl font-bold leading-tight text-fg-inv sm:text-4xl">
            The deductible shouldn&apos;t be the reason you wait.
          </h2>
          <p className="mt-4 max-w-xl text-fg-inv-dim">
            Texas wind and hail deductibles usually run 1 to 2% of your home&apos;s
            insured value, so a storm can mean thousands before anyone starts.
            We finance it ourselves, at zero interest, and the work gets
            scheduled now.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button href="/financing">See the plans</Button>
            <Link
              href="/schedule"
              className="rounded-md border border-line px-6 py-3.5 font-display font-bold text-fg-inv transition-colors hover:border-bolt"
            >
              Book an inspection
            </Link>
          </div>
        </div>

        <div className="rounded-card border border-line bg-ink p-7">
          <ul className="space-y-4">
            {[
              { h: "0% on both plans", p: "Pay in 4 months or spread it over 12. No finance charge either way, so what you finance is what you pay." },
              { h: "We are the lender", p: "Not a referral to a finance company. No application to a bank, no rate set by your credit score." },
              { h: "You still pay it in full", p: "Every dollar of your deductible, just spread out. A contractor covering it is a crime in Texas, and we follow that." },
            ].map((i) => (
              <li key={i.h} className="flex gap-3">
                <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-bolt">
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-ink">
                    <path d="M9 16.2l-3.5-3.5L4 14.2 9 19.2l11-11-1.4-1.4z" />
                  </svg>
                </span>
                <span>
                  <strong className="font-display text-fg-inv">{i.h}</strong>
                  <span className="mt-0.5 block text-sm leading-relaxed text-fg-inv-dim">{i.p}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-6 border-t border-line pt-4 text-xs leading-relaxed text-fg-inv-dim">
            Subject to approval. Final terms in writing before you sign.
          </p>
        </div>
      </Container>
    </section>
  );
}

/* ----------------------------------------------------------------- HERO */
function Hero({
  initialDays,
}: {
  initialDays?: { date: string; dayLabel: string; slots: { start: string; timeLabel: string }[] }[];
}) {
  return (
    <section className="relative overflow-hidden bg-ink">
      <Image
        src="/photos/storm-home-v2.jpg"
        alt="Texas brick home under a dark storm sky"
        fill
        priority
        sizes="100vw"
        className="object-cover object-[60%_center] opacity-90"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/50 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-ink to-transparent" />
      <div className="absolute inset-0 grid-texture opacity-25" />
      <div className="absolute -right-40 -top-40 h-96 w-96 rounded-full bg-bolt/10 blur-[120px]" />
      <Container className="relative grid items-center gap-14 py-16 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:py-24">
        <div>
          <Kicker className="mb-6">
            Roofing &amp; storm restoration · Dallas–Fort Worth
          </Kicker>
          <h1 className="font-display text-[2.7rem] leading-[0.95] text-fg-inv sm:text-6xl md:text-[4.2rem]">
            Hail damage, or not?{" "}
            <br />
            <span className="bolt-underline">We&apos;ll tell you straight.</span>
          </h1>
          <p className="mt-7 max-w-xl text-lg leading-relaxed text-fg-inv-dim">
            Leak, missing shingles, hail. We inspect it free and tell you
            straight, storm claim or not. One accountable, insured crew,
            documented from inspection to final walk.
          </p>

          {/* Conversion pillars, storm-first, credibility */}
          <div className="mt-8 flex flex-wrap gap-x-8 gap-y-4 border-t border-line pt-6">
            {[
              { t: "Free roof inspection", d: "Storm claim or cash, honest read" },
              { t: "Insured & accountable", d: `${site.liabilityCoverage} liability coverage` },
            ].map((p) => (
              <div key={p.t} className="flex items-start gap-2.5">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-bolt" />
                <div>
                  <div className="font-display text-sm font-bold uppercase tracking-wider text-fg-inv">
                    {p.t}
                  </div>
                  <div className="text-sm text-fg-inv-dim">{p.d}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-9 grid gap-3 sm:grid-cols-2">
            <a
              href="/free-inspection"
              className="group rounded-card border border-line bg-ink-2 p-5 transition-colors hover:border-bolt"
            >
              <div className="font-display text-lg font-bold text-fg-inv">
                Book a free inspection
              </div>
              <div className="mt-0.5 text-sm text-fg-inv-dim">
                Documented for your claim, no cost, no pressure.
              </div>
              <div className="mt-2 font-display text-sm font-bold text-bolt">
                Get started →
              </div>
            </a>
            <a
              href="/roof-claim-check"
              className="group rounded-card border border-line bg-ink-2 p-5 transition-colors hover:border-bolt"
            >
              <div className="font-display text-lg font-bold text-fg-inv">
                Do I have a claim?
              </div>
              <div className="mt-0.5 text-sm text-fg-inv-dim">
                Free 60-second eligibility check.
              </div>
              <div className="mt-2 font-display text-sm font-bold text-bolt">
                Check my roof →
              </div>
            </a>
          </div>

          <div className="mt-10 flex flex-wrap items-center gap-x-7 gap-y-3 text-sm text-fg-inv-dim">
            <span className="inline-flex items-center gap-2">
              <Stars />
              <strong className="text-fg-inv">{site.googleRating}</strong> (
              {site.googleReviewCount} reviews)
            </span>
            <span className="h-4 w-px bg-line" />
            <span>
              <strong className="text-fg-inv">Insured &amp; accountable</strong>
            </span>
            <span className="h-4 w-px bg-line" />
            <span>
              <strong className="text-fg-inv">20-year</strong> roofing
              project manager
            </span>
            <span className="h-4 w-px bg-line" />
            <span>
              <strong className="text-fg-inv">{site.liabilityCoverage}</strong>{" "}
              insured
            </span>
          </div>
        </div>

        {/* Booking card, right in the hero. Self-serve by default: it books
            straight onto the schedule and doesn't depend on anyone checking
            the inbox. "Just call me" is still there for people who want it. */}
        <div id="quote" className="scroll-mt-24">
          <div className="rounded-card border border-line bg-ink-2 p-7 shadow-2xl">
            <h2 className="font-display text-2xl font-bold text-fg-inv">
              Book your free roof inspection
            </h2>
            <p className="mt-1.5 text-sm text-fg-inv-dim">
              Pick a two-hour arrival window and it&apos;s on our board right
              away, no waiting on a callback.
            </p>
            <div className="mt-6">
              <InspectionCapture source="homepage" initialDays={initialDays} />
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}

/* ------------------------------------------------------------- TRUST BAR */
function TrustBar() {
  const items = [
    {
      big: <>Insured</>,
      small: "& accountable Texas contractor",
    },
    {
      big: <>In&#8209;house</>,
      small: "Our own crews, not subcontractors",
    },
    {
      big: (
        <>
          <CountUp to={Number(site.googleRating)} decimals={1} />★
        </>
      ),
      small: `${site.googleReviewCount} Google reviews`,
    },
    { big: "1-yr", small: "workmanship guarantee" },
  ];
  return (
    <section className="border-y border-line bg-ink-2">
      <Container className="grid grid-cols-2 divide-x divide-line md:grid-cols-4">
        {items.map((it, i) => (
          <div key={i} className="px-4 py-7 text-center">
            <div className="font-display text-3xl font-extrabold text-bolt">
              {it.big}
            </div>
            <div className="mt-1 text-xs uppercase tracking-wide text-fg-inv-dim">
              {it.small}
            </div>
          </div>
        ))}
      </Container>
    </section>
  );
}

/* ---------------------------------------------------------------- WEDGE */
function Wedge() {
  const bullets = [
    {
      h: "We're insured & accountable",
      p: `Backed by $2,000,000 in liability coverage and a documented 1-year workmanship guarantee, a real, accountable company, not a fly-by-night storm crew.`,
    },
    {
      h: "One accountable crew",
      p: "Our own crews handle your roof, inspection to final walk, no subcontractor finger-pointing.",
    },
    {
      h: "Built to show up, not just sign you up",
      p: "Our own crews, scheduled by us, so you can usually get on the calendar this week instead of next month.",
    },
    {
      h: "We'll tell you if your roof is fine",
      p: "No manufactured damage, no scare inspections. If there's nothing worth claiming, you'll hear exactly that, and you'll have it in writing.",
    },
  ];
  return (
    <section className="bg-paper py-20 sm:py-28">
      <Container className="grid gap-12 lg:grid-cols-2 lg:items-center">
        <div>
          <SectionHeading
            kicker="Why PowerEdge"
            title="The one contractor you can actually verify."
            intro="Texas doesn't license roofers. Anyone with a ladder and a magnet sign can knock your door after a storm. We hold ourselves to a higher bar anyway, insured and accountable as a company, with the reviews and workmanship guarantee to back it up."
          />
          <ul className="mt-8 space-y-5">
            {bullets.map((b) => (
              <li key={b.h} className="flex gap-4">
                <span className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-bolt">
                  <svg viewBox="0 0 24 24" className="h-4 w-4 fill-ink">
                    <path d="M9 16.2l-3.5-3.5L4 14.2 9 19.2l11-11-1.4-1.4z" />
                  </svg>
                </span>
                <div>
                  <h3 className="font-display text-lg font-bold text-fg">
                    {b.h}
                  </h3>
                  <p className="mt-0.5 text-fg-dim">{b.p}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Verify card */}
        <div className="rounded-card border border-paper-2 bg-ink p-9 text-fg-inv shadow-xl">
          <Kicker className="mb-5">Don&apos;t take our word</Kicker>
          <p className="font-display text-2xl font-bold leading-snug">
            A real company stands behind the work.
          </p>
          <p className="mt-3 text-fg-inv-dim">
            Every roof runs under one accountable, insured team, no
            subcontractor finger-pointing, and an honest verdict in writing
            even when the answer is &ldquo;your roof is fine.&rdquo;
          </p>
          <div className="mt-6 rounded-md border border-line bg-ink-2 p-5">
            <div className="text-xs uppercase tracking-wider text-fg-inv-dim">
              Coverage
            </div>
            <div className="mt-1 font-display text-3xl font-extrabold text-bolt">
              {site.liabilityCoverage} liability
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}

/* ------------------------------------------------------------- SERVICES */
function ServicesGrid() {
  return (
    <section className="bg-ink py-20 sm:py-28">
      <Container>
        <SectionHeading
          dark
          kicker="What we do"
          title="Roofing, home repair, and commercial, one insured, accountable team."
          intro="Storm restoration and roof replacement for homes, home repair, and full commercial roofing for property managers. Free inspections, no runaround."
        />
        <div className="mt-12 grid gap-5 sm:grid-cols-2">
          {services.map((s) => (
            <Link
              key={s.slug}
              href={`/${s.slug}`}
              className="group flex flex-col rounded-card border border-line bg-ink-2 p-8 transition-colors hover:border-bolt"
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display text-2xl font-bold text-fg-inv">
                  {s.title}
                </h3>
                <span
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                    s.pricingMode === "transparent"
                      ? "bg-bolt/15 text-bolt"
                      : "bg-steel text-fg-inv-dim"
                  }`}
                >
                  {s.pricingMode === "transparent"
                    ? "Up-front pricing"
                    : "Free quote"}
                </span>
              </div>
              <p className="mt-3 text-fg-inv-dim">{s.blurb}</p>
              <ul className="mt-5 space-y-2 text-sm text-fg-inv-dim">
                {s.bullets.slice(0, 3).map((b) => (
                  <li key={b} className="flex gap-2">
                    <span className="text-bolt">, </span>
                    {b}
                  </li>
                ))}
              </ul>
              <span className="mt-6 font-display font-bold text-bolt opacity-0 transition-opacity group-hover:opacity-100">
                Explore {s.short} →
              </span>
            </Link>
          ))}
        </div>
      </Container>
    </section>
  );
}

/* ---------------------------------------------------- CLAIM CHECK BAND */
function ClaimCheckBand() {
  return (
    <section className="bg-ink py-20 sm:py-28">
      <Container>
        <div className="overflow-hidden rounded-card border border-bolt/30 bg-gradient-to-br from-ink-2 to-ink shadow-xl">
          <div className="grid lg:grid-cols-2">
            <div className="p-9 sm:p-12">
              <Kicker className="mb-5">Free 60-second claim check</Kicker>
              <h2 className="font-display text-3xl font-bold leading-tight text-fg-inv sm:text-4xl">
                Was hail reported near your home? Find out before you call anyone.
              </h2>
              <p className="mt-4 text-fg-inv-dim">
                Enter your address and answer three quick questions. We check
                the hail reported near your home and give you a straight read,
                no salesperson, no obligation. Whether to file is always your
                call.
              </p>
              <ClaimCheckInline />
            </div>
            <div className="relative hidden border-l border-line bg-ink-2 p-12 lg:flex lg:items-center">
              <div className="w-full rounded-card border-2 border-bolt bg-bolt/10 p-6">
                <div className="text-xs font-bold uppercase tracking-wider text-bolt">
                  Good news
                </div>
                <div className="mt-2 font-display text-2xl font-extrabold leading-tight text-fg-inv">
                  Reported hail activity near your address.
                </div>
                <div className="mt-4 rounded-md border border-line bg-ink p-3 text-sm text-fg-inv-dim">
                  3 hail reports within 15 mi · largest 2″ · ~7 months left to
                  file
                </div>
                <div className="mt-3 text-center text-sm text-fg-inv-dim">
                  Worth a free inspection to find out for sure.
                </div>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}

/* ------------------------------------------------- STORM RESTORATION */
function StormRestoration() {
  const steps = [
    {
      h: "We inspect and document: free",
      p: "Photos, measurements, and a written damage assessment, so your claim is built on evidence, not guesswork.",
    },
    {
      h: "You file; we coordinate with your adjuster",
      p: "We meet your adjuster on-site and document the full scope so nothing legitimate gets missed. We don't act as your public adjuster. That's the law, and it protects you.",
    },
    {
      h: "We do the roof: you deal with your insurer",
      p: "We document the damage and meet your adjuster on-site. What you owe and what your policy covers is between you and your insurance company.",
    },
  ];
  return (
    <section className="relative overflow-hidden bg-ink py-20 sm:py-28">
      <div className="absolute inset-y-0 left-0 w-1.5 bg-ember" />
      <Container className="grid gap-12 lg:grid-cols-2 lg:items-start">
        <div>
          <p className="kicker text-ember">Storm &amp; hail damage</p>
          <h2 className="mt-4 font-display text-3xl font-bold text-fg-inv sm:text-4xl">
            Hail damage? We make the insurance claim simple, and by the book.
          </h2>
          <p className="mt-4 text-fg-inv-dim">
            A storm claim is where homeowners get burned by fly-by-night roofers.
            Here&apos;s how we do it differently: no waiving your deductible, no
            posing as your adjuster, just an honest claim and a roof done right.
          </p>
          <ol className="mt-8 space-y-5">
            {steps.map((s, i) => (
              <li key={s.h} className="flex gap-4">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-bolt font-display text-sm font-extrabold text-ink">
                  {i + 1}
                </span>
                <div>
                  <h3 className="font-display text-lg font-bold text-fg-inv">
                    {s.h}
                  </h3>
                  <p className="mt-0.5 text-sm leading-relaxed text-fg-inv-dim">
                    {s.p}
                  </p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-8">
            <Button href="/roof-claim-check">Check if I have a claim →</Button>
          </div>
          <p className="mt-4 text-sm text-fg-inv-dim">
            Already know you&apos;re filing?{" "}
            <a href="/claim-prep" className="font-bold text-bolt hover:text-bolt-hi">
              Self-serve: prep your claim →
            </a>{" "}
            and we&apos;ll show up ready to fix it.
          </p>
        </div>

        <div className="lg:sticky lg:top-24">
          <div className="rounded-card border border-line bg-ink-2 p-6">
            <div className="text-xs uppercase tracking-wider text-fg-inv-dim">
              Why homeowners verify us first
            </div>
            <div className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-fg-inv-dim">Liability coverage</span>
                <span className="font-display font-bold text-bolt">
                  {site.liabilityCoverage}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-line pt-3">
                <span className="text-fg-inv-dim">Workmanship guarantee</span>
                <span className="font-display font-bold text-fg-inv">
                  {site.workmanshipGuarantee}
                </span>
              </div>
              <p className="pt-1 text-xs leading-relaxed text-fg-inv-dim">
                Ask any storm-chasing crew to show you the same. We can back
                every one of these up.
              </p>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}

/* ------------------------------------------------------------------ TEAM */
function Team() {
  return (
    <section className="bg-paper py-20 sm:py-28">
      <Container>
        <SectionHeading
          kicker="Who's on the truck"
          title="Real names. Real decades on the job."
          align="center"
        />
        <div className="mx-auto mt-12 grid max-w-3xl gap-6 sm:grid-cols-2">
          {site.team.map((person) => (
            <div
              key={person.name}
              className="rounded-card border border-paper-2 bg-white p-8 shadow-sm"
            >
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-ink font-display text-xl font-extrabold text-bolt">
                {person.name
                  .split(" ")
                  .map((n) => n[0])
                  .join("")}
              </div>
              <h3 className="mt-5 font-display text-xl font-bold text-fg">
                {person.name}
              </h3>
              <p className="font-semibold text-bolt-deep">{person.role}</p>
              <p className="text-sm text-fg-dim">{person.cred}</p>
              <p className="mt-4 text-sm leading-relaxed text-fg-dim">
                {person.bio}
              </p>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}

/* ---------------------------------------------------------- SERVICE AREAS */
function ServiceAreas() {
  return (
    <section className="bg-ink py-20 sm:py-28">
      <Container>
        <SectionHeading
          dark
          kicker="Where we work"
          title="Serving the DFW metroplex."
          align="center"
        />
        <div className="mx-auto mt-10 flex max-w-3xl flex-wrap justify-center gap-3">
          {cities.map((c) => (
            <Link
              key={c.slug}
              href={`/service-areas/${c.slug}`}
              className="rounded-full border border-line bg-ink-2 px-5 py-2.5 font-display text-sm font-bold text-fg-inv transition-colors hover:border-bolt hover:text-bolt"
            >
              {c.name}
            </Link>
          ))}
        </div>
        <p className="mt-8 text-center text-fg-inv-dim">
          Don&apos;t see your town? We cover {site.serviceArea}.{" "}
          <Link href="/contact" className="text-bolt hover:underline">
            Just ask.
          </Link>
        </p>
      </Container>
    </section>
  );
}

/* --------------------------------------------------------------- FINAL CTA */
function FinalCTA() {
  return (
    <section className="bg-bolt py-20 sm:py-24">
      <Container className="grid items-center gap-12 lg:grid-cols-2">
        <div>
          <h2 className="font-display text-4xl font-extrabold leading-tight text-ink sm:text-5xl">
            Get a crew you can verify.
          </h2>
          <p className="mt-5 max-w-md text-lg text-ink/80">
            Free roof inspection, upfront pricing, and a real person
            on the phone. Tell us what&apos;s going on.
          </p>
          <div className="mt-8">
            <a
              href={site.phoneHref}
              className="font-display text-2xl font-extrabold text-ink"
            >
              {site.phone}
            </a>
          </div>
        </div>
        <div className="rounded-card bg-ink p-7 shadow-2xl">
          <LeadForm />
        </div>
      </Container>
    </section>
  );
}
