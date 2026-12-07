import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Container, Kicker } from "@/components/ui";
import { CtaBand } from "@/components/blocks";
import { FaqSection } from "@/components/service-blocks";
import { Breadcrumbs } from "@/components/Schema";
import { getCity, type City } from "@/lib/cities";
import { site } from "@/lib/site";
import {
  NEAR_MI,
  PAGE_MIN_IN,
  hailNear,
  niceDay,
  serviceAreaHail,
  stoneSize,
  twelveMonthsAgo,
  type CityHail,
  type StormDay,
} from "@/lib/hailHistory";

/**
 * One city's hail history: when hail was last reported within NEAR_MI of the
 * city center, the largest stone, and every storm day since we began
 * recording. The page an answer engine can quote for "when did it last hail
 * in Plano". Same National Weather Service data as the city service page,
 * which keeps the last 12 months and links here for the rest.
 */
// Rendered per request so the page never ships empty from a build that has no
// database access (a container build carries no secrets). The hail data itself
// is still cached for 6 hours by the fetch in lib/hailHistory.ts.
export const dynamic = "force-dynamic";

const SINCE = "2025-08-01T00:00:00Z";


export async function generateMetadata({ params }: { params: Promise<{ city: string }> }): Promise<Metadata> {
  const { city } = await params;
  const c = getCity(city);
  if (!c) return {};
  return {
    title: `${c.name} Hail Reports: Last Hail Date and Every Storm Day`,
    description: `When hail was last reported within ${NEAR_MI} miles of ${c.name}, TX, the largest stone, and every National Weather Service hail day since August 2025. Updated automatically.`,
    alternates: { canonical: `${site.url}/hail-reports/city/${c.slug}` },
  };
}

function lead(c: City, h: CityHail, last12: StormDay[]) {
  if (!h.last) {
    return `The National Weather Service hasn't logged a hail report within ${NEAR_MI} miles of ${c.name}, TX since August 2025, when PowerEdge began recording reports.`;
  }
  const where = h.last.biggestTown ? ` near ${h.last.biggestTown}` : "";
  const n = last12.length;
  const big12 = last12.reduce<StormDay | null>((m, d) => (!m || d.maxIn > m.maxIn ? d : m), null);
  const tail =
    n === 0
      ? ` There has been no hail day near ${c.name} in the last 12 months.`
      : ` In the last 12 months there ${n === 1 ? "has been 1 hail day" : `have been ${n} hail days`} near ${c.name}${
          big12 && big12.date !== h.last.date ? `; the largest was ${stoneSize(big12.maxIn)} on ${niceDay(big12.date)}` : ""
        }.`;
  return `The most recent National Weather Service hail report within ${NEAR_MI} miles of ${c.name}, TX was on ${niceDay(h.last.date)}, up to ${stoneSize(h.last.maxIn)}${where}.${tail}`;
}

export default async function CityHailPage({ params }: { params: Promise<{ city: string }> }) {
  const { city } = await params;
  const c = getCity(city);
  if (!c) notFound();
  const h = hailNear(c, await serviceAreaHail(SINCE));
  const cutoff = twelveMonthsAgo().slice(0, 10);
  const last12 = h.days.filter((d) => d.date >= cutoff);
  const summary = lead(c, h, last12);
  const updated = new Date().toLocaleDateString("en-US", { timeZone: "America/Chicago", month: "long", day: "numeric", year: "numeric" });

  const faqs = [
    { q: `When did it last hail in ${c.name}, TX?`, a: summary },
    {
      q: `How big was the largest hail reported near ${c.name}?`,
      a: h.biggest
        ? `${stoneSize(h.biggest.maxIn)} on ${niceDay(h.biggest.date)}${h.biggest.biggestTown ? `, reported near ${h.biggest.biggestTown}` : ""}. That is the largest National Weather Service report within ${NEAR_MI} miles of ${c.name} since August 2025.`
        : `No hail has been reported within ${NEAR_MI} miles of ${c.name} since August 2025.`,
    },
    {
      q: `Does a hail report near ${c.name} mean my roof is damaged?`,
      a: "Not necessarily. A report marks where hail was seen, not every roof it fell on. Hail an inch or larger can bruise or crack asphalt shingles, and dented gutters, vents and A/C fins are common signs. Only an inspection tells you about your roof, and ours is free with the verdict in writing.",
    },
    {
      q: "How do I check my exact address?",
      a: "Use the free roof claim check: enter your address and see every National Weather Service hail report on record near your home, in seconds, with no call required.",
    },
    {
      q: "Where does this data come from?",
      a: `National Weather Service local storm reports, filtered to reports within ${NEAR_MI} miles of ${c.name}'s center and grouped by Central-time day. PowerEdge has recorded them since August 2025 and refreshes this page every six hours.`,
    },
  ];

  const dataset = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: `Hail reports near ${c.name}, TX`,
    description: `National Weather Service hail reports within ${NEAR_MI} miles of ${c.name}, Texas, grouped by storm day, with the largest stone reported and the towns it was reported near.`,
    url: `${site.url}/hail-reports/city/${c.slug}`,
    creator: { "@type": "Organization", name: site.legalName, url: site.url },
    isBasedOn: "https://www.weather.gov/fwd/",
    temporalCoverage: `${SINCE.slice(0, 10)}/..`,
    spatialCoverage: { "@type": "Place", name: `${c.name}, Texas`, geo: { "@type": "GeoCoordinates", latitude: c.lat, longitude: c.lon } },
    dateModified: h.last ? `${h.last.date}T23:59:00-06:00` : SINCE,
    variableMeasured: "Hail diameter reported (inches)",
  };

  return (
    <>
      <Breadcrumbs trail={[{ name: "Hail reports", path: "/hail-reports" }, { name: c.name, path: `/hail-reports/city/${c.slug}` }]} />
      <section className="relative overflow-hidden bg-ink">
        <div className="absolute inset-0 grid-texture opacity-60" />
        <Container className="relative py-14 sm:py-16">
          <Kicker className="mb-4">
            <Link href="/hail-reports" className="hover:underline">Hail reports</Link> · {c.name} · Updated {updated}
          </Kicker>
          <h1 className="max-w-3xl font-display text-3xl leading-[1.02] text-fg-inv sm:text-4xl md:text-5xl">
            Hail reported near {c.name}, TX
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-fg-inv-dim">{summary}</p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Link href="/roof-claim-check" className="inline-flex items-center justify-center rounded-full bg-bolt px-6 py-3 font-display font-bold text-ink">
              Check your address →
            </Link>
            <Link href={`/service-areas/${c.slug}`} className="inline-flex items-center justify-center rounded-full border-2 border-bolt px-6 py-3 font-display font-bold text-bolt hover:bg-bolt/10">
              Roofing in {c.name}
            </Link>
          </div>
        </Container>
      </section>

      <section className="bg-paper py-14 sm:py-16">
        <Container className="max-w-4xl">
          <h2 className="font-display text-2xl font-bold text-fg">
            Every hail day within {NEAR_MI} miles of {c.name} since August 2025
          </h2>
          {h.days.length ? (
            <div className="mt-5 overflow-x-auto rounded-card border border-paper-2 bg-white">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="bg-paper text-xs uppercase tracking-wider text-fg-dim">
                  <tr>
                    <th scope="col" className="px-4 py-3">Date</th>
                    <th scope="col" className="px-4 py-3">Largest reported</th>
                    <th scope="col" className="px-4 py-3">Reported near</th>
                    <th scope="col" className="px-4 py-3 text-right">Reports</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-paper-2">
                  {h.days.map((d) => (
                    <tr key={d.date}>
                      <td className="px-4 py-3 font-semibold whitespace-nowrap">
                        {d.maxIn >= PAGE_MIN_IN ? (
                          <Link href={`/hail-reports/${d.date}`} className="text-bolt-deep hover:underline">
                            {niceDay(d.date)}
                          </Link>
                        ) : (
                          niceDay(d.date)
                        )}
                      </td>
                      <td className="px-4 py-3 text-fg-dim whitespace-nowrap">{stoneSize(d.maxIn)}</td>
                      <td className="px-4 py-3 text-fg-dim">{d.towns.slice(0, 3).join(", ")}</td>
                      <td className="px-4 py-3 text-right text-fg-dim">{d.reports}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-4 text-fg-dim">No reports within {NEAR_MI} miles of {c.name} since August 2025.</p>
          )}
          <p className="mt-4 text-sm text-fg-dim">
            A report marks where hail was seen, not every street it fell on. Days link to the full DFW report for that
            storm when the largest stone was an inch or more.{" "}
            <Link href="/hail-reports" className="font-semibold text-bolt-deep underline">
              All DFW hail reports
            </Link>
          </p>

          <h2 className="mt-12 font-display text-2xl font-bold text-fg">If you live near one of these reports</h2>
          <ol className="mt-4 space-y-3 text-fg-dim">
            <li>
              <strong className="text-fg">1. Check your address.</strong> The{" "}
              <Link href="/roof-claim-check" className="font-semibold text-bolt-deep underline">free claim check</Link>{" "}
              shows every hail report on record near your home.
            </li>
            <li>
              <strong className="text-fg">2. Look from the ground.</strong> Dented gutters, downspouts, roof vents and A/C fins,
              and shingle granules collecting at the downspouts, are common signs. Stay off the roof.
            </li>
            <li>
              <strong className="text-fg">3. Get it documented.</strong> A{" "}
              <Link href="/schedule" className="font-semibold text-bolt-deep underline">free inspection</Link> gives you photos
              and a written verdict, including when the answer is that your roof is fine. You decide what&apos;s next.
            </li>
          </ol>
        </Container>
      </section>

      <FaqSection faqs={faqs} title={`${c.name} hail questions, answered straight.`} />

      <CtaBand
        heading={`Hail reported near ${c.name}? Get the facts first.`}
        sub="A free inspection with photos and a written verdict. If your roof is fine, we tell you that too."
      />

      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: JSON.stringify(dataset) }}
      />
    </>
  );
}
