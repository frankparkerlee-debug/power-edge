import type { Metadata } from "next";
import Link from "next/link";
import { Container, Kicker } from "@/components/ui";
import { CtaBand } from "@/components/blocks";
import { Breadcrumbs } from "@/components/Schema";
import { cities } from "@/lib/cities";
import { services } from "@/lib/services";
import { site } from "@/lib/site";
import { NEAR_MI, SERVICE_COUNTIES, allCitiesHail, niceDay, serviceAreaHail, stoneSize, twelveMonthsAgo } from "@/lib/hailHistory";

/**
 * Service-area hub: the one page that lists every city page, grouped by
 * county, with the hail reported near each in the last 12 months. Gives the
 * 16 city pages a parent (breadcrumbs, internal links) and answers "do you
 * cover X" for the whole of North Texas in one place.
 */
// Rendered per request so the page never ships empty from a build that has no
// database access (a container build carries no secrets). The hail data itself
// is still cached for 6 hours by the fetch in lib/hailHistory.ts.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Service Areas: DFW & North Texas Roofing",
  description:
    "Where PowerEdge inspects and replaces roofs: 16 Dallas–Fort Worth cities across 11 North Texas counties, with the hail reported near each one in the last 12 months.",
  alternates: { canonical: `${site.url}/service-areas` },
};

export default async function ServiceAreasPage() {
  const hail = allCitiesHail(await serviceAreaHail(twelveMonthsAgo()));
  const byCounty = new Map<string, typeof hail>();
  for (const h of hail) {
    const k = h.city.county;
    byCounty.set(k, [...(byCounty.get(k) ?? []), h]);
  }
  const countyNames = SERVICE_COUNTIES.map((c) => `${c} County`);

  const list = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "PowerEdge service areas",
    itemListElement: cities.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: `${c.name}, TX`,
      url: `${site.url}/service-areas/${c.slug}`,
    })),
  };

  return (
    <>
      <Breadcrumbs trail={[{ name: "Service areas", path: "/service-areas" }]} />
      <section className="relative overflow-hidden bg-ink">
        <div className="absolute inset-0 grid-texture opacity-60" />
        <Container className="relative py-14 sm:py-20">
          <Kicker className="mb-4">Service areas · {SERVICE_COUNTIES.length} North Texas counties</Kicker>
          <h1 className="max-w-3xl font-display text-4xl leading-[0.98] text-fg-inv sm:text-5xl">
            Where we work: Dallas–Fort Worth and North Texas.
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-fg-inv-dim">
            Our own crews cover {countyNames.slice(0, -1).join(", ")} and {countyNames.at(-1)}. These are the
            cities we have pages for, with the hail the National Weather Service reported within {NEAR_MI}{" "}miles of
            each in the last 12 months. If your town isn&apos;t listed, the county is what matters: call{" "}
            <a href={site.phoneHref} className="font-semibold text-bolt hover:underline">
              {site.phone}
            </a>
            .
          </p>
        </Container>
      </section>

      <section className="bg-paper py-16 sm:py-20">
        <Container className="max-w-5xl">
          <div className="overflow-x-auto rounded-card border border-paper-2 bg-white">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-paper text-xs uppercase tracking-wider text-fg-dim">
                <tr>
                  <th scope="col" className="px-4 py-3">City</th>
                  <th scope="col" className="px-4 py-3">County</th>
                  <th scope="col" className="px-4 py-3">Last hail reported nearby</th>
                  <th scope="col" className="px-4 py-3 text-right">Hail days, 12 months</th>
                  <th scope="col" className="px-4 py-3"><span className="sr-only">Hail history</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-paper-2">
                {hail.map((h) => (
                  <tr key={h.city.slug}>
                    <td className="px-4 py-3 font-semibold">
                      <Link href={`/service-areas/${h.city.slug}`} className="text-bolt-deep hover:underline">
                        {h.city.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-fg-dim">{h.city.county}</td>
                    <td className="px-4 py-3 text-fg-dim">
                      {h.last ? `${niceDay(h.last.date)}, up to ${stoneSize(h.last.maxIn)}` : "None in the last 12 months"}
                    </td>
                    <td className="px-4 py-3 text-right text-fg-dim">{h.days.length}</td>
                    <td className="px-4 py-3 text-right">
                      <Link href={`/hail-reports/city/${h.city.slug}`} className="whitespace-nowrap font-semibold text-bolt-deep hover:underline">
                        Hail history →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-sm text-fg-dim">
            Reports come from National Weather Service local storm reports and mark where hail was seen, not every
            street it fell on.{" "}
            <Link href="/hail-reports" className="font-semibold text-bolt-deep underline">
              All DFW hail reports
            </Link>{" "}
            ·{" "}
            <Link href="/roof-claim-check" className="font-semibold text-bolt-deep underline">
              Check your exact address
            </Link>
          </p>

          <h2 className="mt-14 font-display text-2xl font-bold text-fg">By county</h2>
          <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[...byCounty.entries()].map(([county, rows]) => (
              <div key={county} className="rounded-card border border-paper-2 bg-white p-6">
                <h3 className="font-display text-lg font-bold text-fg">{county}</h3>
                <ul className="mt-3 space-y-1.5 text-sm">
                  {rows.map((h) => (
                    <li key={h.city.slug}>
                      <Link href={`/service-areas/${h.city.slug}`} className="text-fg underline-offset-2 hover:text-bolt-deep hover:underline">
                        {h.city.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <div className="rounded-card border border-paper-2 bg-white p-6">
              <h3 className="font-display text-lg font-bold text-fg">Also served</h3>
              <p className="mt-3 text-sm text-fg-dim">
                {countyNames.filter((c) => !byCounty.has(c)).join(", ")}. Same crews, same free inspection.
              </p>
            </div>
          </div>

          <h2 className="mt-14 font-display text-2xl font-bold text-fg">What we do in every one of them</h2>
          <div className="mt-5 grid gap-5 sm:grid-cols-3">
            {services.map((s) => (
              <Link key={s.slug} href={`/${s.slug}`} className="rounded-card border border-paper-2 bg-white p-6 shadow-sm transition-shadow hover:shadow-md">
                <h3 className="font-display text-lg font-bold text-fg">{s.title}</h3>
                <p className="mt-2 text-sm text-fg-dim">{s.blurb}</p>
              </Link>
            ))}
          </div>
        </Container>
      </section>

      <CtaBand
        heading="Not sure we cover you?"
        sub={`Call ${site.phone} or book a free inspection. If you're in one of our ${SERVICE_COUNTIES.length} counties, we come out.`}
      />

      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: JSON.stringify(list) }}
      />
    </>
  );
}
