import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Container, Kicker } from "@/components/ui";
import { CtaBand } from "@/components/blocks";
import { FaqSection } from "@/components/service-blocks";
import { guides, getGuide } from "@/lib/guides";
import { site } from "@/lib/site";
import { Breadcrumbs, BUSINESS_ID, DEFAULT_IMAGE } from "@/components/Schema";

export function generateStaticParams() {
  return guides.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const g = getGuide(slug);
  if (!g) return {};
  return {
    title: g.title,
    description: g.description,
    alternates: { canonical: `${site.url}/guides/${g.slug}` },
  };
}

export default async function GuidePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const g = getGuide(slug);
  if (!g) notFound();

  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: g.h1,
    description: g.description,
    image: [DEFAULT_IMAGE],
    inLanguage: "en-US",
    datePublished: g.datePublished,
    dateModified: g.dateModified ?? g.datePublished,
    author: { "@type": "Organization", "@id": BUSINESS_ID, name: site.legalName, url: site.url },
    ...(g.sources?.length ? { citation: g.sources.map((x) => x.url) } : {}),
    publisher: {
      "@type": "Organization",
      name: site.legalName,
      logo: { "@type": "ImageObject", url: `${site.url}/brand/poweredge-icon.png` },
    },
    mainEntityOfPage: `${site.url}/guides/${g.slug}`,
  };

  const others = guides.filter((x) => x.slug !== g.slug);

  return (
    <>
      <article>
        {/* Hero */}
        <section className="relative overflow-hidden bg-ink">
          <div className="absolute inset-0 grid-texture opacity-60" />
          <Container className="relative py-14 sm:py-16">
            <Kicker className="mb-4">
              {g.category} · {g.readMins} min read · Updated{" "}
              {new Date(`${g.dateModified ?? g.datePublished}T12:00:00`).toLocaleDateString("en-US", {
                month: "long",
                day: "numeric",
                year: "numeric",
              })}
            </Kicker>
            <h1 className="max-w-3xl font-display text-3xl leading-[1.02] text-fg-inv sm:text-4xl md:text-5xl">
              {g.h1}
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-fg-inv-dim">
              {g.intro}
            </p>
          </Container>
        </section>

        {/* Body */}
        <section className="bg-paper py-16 sm:py-20">
          <Container className="max-w-3xl">
            <div className="space-y-10">
              {g.sections.map((s) => (
                <div key={s.h}>
                  <h2 className="font-display text-2xl font-bold text-fg">
                    {s.h}
                  </h2>
                  {s.p.map((para, i) => (
                    <p
                      key={i}
                      className="mt-3 leading-relaxed text-fg-dim"
                    >
                      {para}
                    </p>
                  ))}
                  {s.bullets && (
                    <ul className="mt-4 space-y-2">
                      {s.bullets.map((b) => (
                        <li key={b} className="flex gap-3 text-fg-dim">
                          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-bolt-deep" />
                          {b}
                        </li>
                      ))}
                    </ul>
                  )}
                  {s.table && (
                    <div className="mt-5 overflow-x-auto rounded-card border border-paper-2 bg-white">
                      <table className="w-full min-w-[520px] text-left text-sm">
                        {s.table.caption && (
                          <caption className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-fg-dim">
                            {s.table.caption}
                          </caption>
                        )}
                        <thead className="bg-paper text-xs uppercase tracking-wider text-fg-dim">
                          <tr>
                            {s.table.head.map((h) => (
                              <th key={h} scope="col" className="px-4 py-3 font-semibold">
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-paper-2">
                          {s.table.rows.map((row) => (
                            <tr key={row.join("|")}>
                              {row.map((cell, j) => (
                                <td key={j} className={j === 0 ? "px-4 py-3 font-semibold text-fg" : "px-4 py-3 text-fg-dim"}>
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {g.sources?.length ? (
              <div className="mt-14 border-t border-paper-2 pt-8">
                <h2 className="font-display text-lg font-bold text-fg">Sources</h2>
                <ul className="mt-3 space-y-1.5 text-sm">
                  {g.sources.map((x) => (
                    <li key={x.url}>
                      <a href={x.url} target="_blank" rel="noopener" className="text-fg-dim underline hover:text-bolt-deep">
                        {x.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {/* Related guides */}
            <div className="mt-14 border-t border-paper-2 pt-8">
              <h2 className="font-display text-lg font-bold text-fg">
                Keep reading
              </h2>
              <ul className="mt-4 space-y-2">
                {others.map((o) => (
                  <li key={o.slug}>
                    <Link
                      href={`/guides/${o.slug}`}
                      className="font-display font-bold text-bolt-deep hover:underline"
                    >
                      {o.h1} →
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </Container>
        </section>
      </article>

      <FaqSection faqs={g.faqs} title="Quick answers" />

      <CtaBand heading={g.cta.heading} sub={g.cta.sub} />

      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema) }}
      />
      <Breadcrumbs trail={[{ name: "Guides", path: "/guides" }, { name: g.h1, path: `/guides/${g.slug}` }]} />
    </>
  );
}
