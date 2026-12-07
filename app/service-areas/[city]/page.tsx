import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Container, SectionHeading } from "@/components/ui";
import { CtaBand, FeatureList } from "@/components/blocks";
import { FaqSection } from "@/components/service-blocks";
import { cities, getCity, type City } from "@/lib/cities";
import { services } from "@/lib/services";
import { site } from "@/lib/site";
import { Breadcrumbs } from "@/components/Schema";
import {
  NEAR_MI,
  PAGE_MIN_IN,
  hailNear,
  niceDay,
  serviceAreaHail,
  stoneSize,
  twelveMonthsAgo,
  type CityHail,
} from "@/lib/hailHistory";

// Rendered per request so the page never ships empty from a build that has no
// database access (a container build carries no secrets). The hail data itself
// is still cached for 6 hours by the fetch in lib/hailHistory.ts.
export const dynamic = "force-dynamic";


export async function generateMetadata({
  params,
}: {
  params: Promise<{ city: string }>;
}): Promise<Metadata> {
  const { city } = await params;
  const c = getCity(city);
  if (!c) return {};
  return {
    title: `${c.name} Roofing: Storm & Hail Repair`,
    description: `Storm and hail roof repair, replacement, and insurance-claim roofing in ${c.name}. Free inspection, honest verdict in writing, rated ${site.googleRating}★.`,
    alternates: { canonical: `${site.url}/service-areas/${c.slug}` },
  };
}

// City-templated FAQs, real answers (FAQPage schema via FaqSection) that
// match what homeowners and AI search actually ask about roofing in a city.
function lastHailAnswer(c: City, h: CityHail) {
  if (!h.last) {
    return `The National Weather Service hasn't logged a hail report within ${NEAR_MI} miles of ${c.name} in the last 12 months. Hail can still damage roofs between reports, so if you saw it, a free inspection will tell you.`;
  }
  const big = h.biggest && h.biggest.date !== h.last.date ? ` The largest in that time was ${stoneSize(h.biggest.maxIn)} on ${niceDay(h.biggest.date)}.` : "";
  return `The most recent National Weather Service hail report within ${NEAR_MI} miles of ${c.name} was on ${niceDay(h.last.date)}, up to ${stoneSize(h.last.maxIn)}${h.last.biggestTown ? ` near ${h.last.biggestTown}` : ""}. There have been ${h.days.length} hail day${h.days.length === 1 ? "" : "s"} near ${c.name} in the last 12 months.${big}`;
}

function cityFaqs(c: City, h: CityHail) {
  return [
    {
      q: `When was hail last reported in ${c.name}?`,
      a: lastHailAnswer(c, h),
    },
    {
      q: `How much does a roof replacement cost in ${c.name}?`,
      a: `Roofs are priced by the square (100 sq ft of roof surface), so the number depends on your roof's size, pitch, material, tear-off and decking, not on a city average. On a covered storm claim you typically pay only your deductible, and you can finance that from $250 down. A free inspection in ${c.name} gets you an exact price in writing, with standard and Class 4 shingles side by side.`,
    },
    {
      q: `Hail was reported near my ${c.name} home. Do I have an insurance claim?`,
      a: `Maybe. Reported hail near your address plus actual damage to your roof is what a claim rests on. Our free roof claim check shows every National Weather Service hail report near your address, and a free inspection documents what's on your roof, in writing, so you can decide whether to file. If your roof is fine, we tell you that in writing.`,
    },
    {
      q: `How fast can you get to my roof in ${c.name}?`,
      a: `Fast. We run our own crews across Dallas–Fort Worth, so inspections in ${c.name} usually happen within days, and sooner right after a storm if you book early.`,
    },
    {
      q: `Do you handle the insurance claim for me?`,
      a: `We document the damage, photos, measurements, a written scope, and coordinate with your adjuster by the book. Texas law doesn't allow a roofer to negotiate your claim or waive your deductible, and we never do either. Doing it right protects you.`,
    },
  ];
}

export default async function CityPage({
  params,
}: {
  params: Promise<{ city: string }>;
}) {
  const { city } = await params;
  const c = getCity(city);
  if (!c) notFound();
  const hail = hailNear(c, await serviceAreaHail(twelveMonthsAgo()));

  return (
    <>
      <Breadcrumbs trail={[{ name: "Service areas", path: "/service-areas" }, { name: c.name, path: `/service-areas/${c.slug}` }]} />
      <section className="relative overflow-hidden bg-ink">
        <div className="absolute inset-0 grid-texture opacity-60" />
        <div className="absolute -right-32 -top-32 h-80 w-80 rounded-full bg-bolt/15 blur-[120px]" />
        <Container className="relative py-16 sm:py-20">
          <p className="kicker text-bolt mb-5">
            <span className="mr-2 inline-block h-2 w-2 translate-y-[-1px] bg-bolt" />
            {c.county} · Insured & accountable
          </p>
          <h1 className="max-w-3xl font-display text-4xl leading-[0.98] text-fg-inv sm:text-5xl md:text-6xl">
            {c.name}&apos;s storm-first roofing company.
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-fg-inv-dim">
            {c.blurb}
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/roof-claim-check"
              className="inline-flex items-center justify-center rounded-md bg-bolt px-6 py-3.5 font-display font-bold text-ink hover:bg-bolt-hi"
            >
              Check my roof for a claim →
            </Link>
            <Link
              href="/free-inspection"
              className="inline-flex items-center justify-center rounded-md border-2 border-bolt px-6 py-3.5 font-display font-bold text-bolt hover:bg-bolt/10"
            >
              Book a free inspection
            </Link>
            <a
              href={site.phoneHref}
              className="inline-flex items-center justify-center rounded-md border border-line px-6 py-3.5 font-display font-bold text-fg-inv hover:border-bolt hover:text-bolt"
            >
              Call {site.phone}
            </a>
          </div>
        </Container>
      </section>

      <section className="bg-paper py-20 sm:py-28">
        <Container>
          <SectionHeading
            kicker={`Serving ${c.name}`}
            title={`Roof repair, replacement & storm claims in ${c.name}.`}
            intro={`The same crew and the same standard across ${c.county}: evidence-based inspections, claims documented by the book, and honest answers, even when the answer is "your roof is fine."`}
          />
          <div className="mt-10 grid gap-5 sm:grid-cols-2">
            {services.map((s) => (
              <Link
                key={s.slug}
                href={`/${s.slug}`}
                className="group rounded-card border border-paper-2 bg-white p-7 shadow-sm transition-shadow hover:shadow-md"
              >
                <h3 className="font-display text-xl font-bold text-fg">
                  {s.title}
                </h3>
                <p className="mt-2 text-sm text-fg-dim">{s.blurb}</p>
                <span className="mt-4 inline-block font-display text-sm font-bold text-bolt-deep">
                  Learn more →
                </span>
              </Link>
            ))}
          </div>

          <div className="mt-12">
            <FeatureList
              items={[
                `Free roof inspections across ${c.name}, verdict in writing`,
                "Deductible financing from $250 down, paid in full over time",
                `Storm & hail insurance claims documented by the book`,
                `Rated ${site.googleRating}★ by North Texas homeowners`,
              ]}
            />
          </div>

          <div className="mt-10">
            <p className="text-sm text-fg-dim">
              <Link href="/service-areas" className="font-semibold text-fg underline-offset-2 hover:text-bolt-deep hover:underline">
                All service areas
              </Link>
              {" · "}Other areas we serve:{" "}
              {cities
                .filter((x) => x.slug !== c.slug)
                .map((x, i, arr) => (
                  <span key={x.slug}>
                    <Link
                      href={`/service-areas/${x.slug}`}
                      className="text-fg underline-offset-2 hover:text-bolt-deep hover:underline"
                    >
                      {x.name}
                    </Link>
                    {i < arr.length - 1 ? ", " : "."}
                  </span>
                ))}
            </p>
          </div>
        </Container>
      </section>

      {/* Hail reported near this city: NWS data, refreshed every 6 hours. */}
      <section className="bg-white py-16 sm:py-20">
        <Container className="max-w-4xl">
          <SectionHeading
            kicker="Hail reports"
            title={`Hail reported near ${c.name} in the last 12 months`}
            intro={lastHailAnswer(c, hail)}
          />
          {hail.days.length ? (
            <ul className="mt-8 divide-y divide-paper-2 rounded-card border border-paper-2 bg-white">
              {hail.days.slice(0, 8).map((d) => (
                <li key={d.date} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-5 py-3 text-sm">
                  <span className="font-semibold text-fg">
                    {d.maxIn >= PAGE_MIN_IN ? (
                      <Link href={`/hail-reports/${d.date}`} className="text-bolt-deep hover:underline">
                        {niceDay(d.date)}
                      </Link>
                    ) : (
                      niceDay(d.date)
                    )}
                  </span>
                  <span className="text-fg-dim">
                    Up to {stoneSize(d.maxIn)}
                    {d.towns.length ? ` · near ${d.towns.slice(0, 3).join(", ")}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          <p className="mt-5 text-sm text-fg-dim">
            Reports within {NEAR_MI} miles of {c.name}’s center, from the National Weather Service. A report marks where hail
            was seen, not every street it fell on.{" "}
            <Link href={`/hail-reports/city/${c.slug}`} className="font-semibold text-bolt-deep underline">
              Every hail report near {c.name}
            </Link>{" "}
            ·{" "}
            <Link href="/hail-reports" className="font-semibold text-bolt-deep underline">
              All DFW hail reports
            </Link>{" "}
            ·{" "}
            <Link href="/roof-claim-check" className="font-semibold text-bolt-deep underline">
              Check your address
            </Link>
          </p>
        </Container>
      </section>

      <FaqSection
        faqs={cityFaqs(c, hail)}
        title={`${c.name} roofing questions, answered straight.`}
      />

      <CtaBand
        heading={`Storm damage in ${c.name}? Get eyes on it free.`}
        sub="Free inspection, documented for your claim, deductible financing from $250 down, and a straight answer either way."
      />
    </>
  );
}
