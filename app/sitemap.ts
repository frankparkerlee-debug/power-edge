import type { MetadataRoute } from "next";
import { site } from "@/lib/site";
import { services } from "@/lib/services";
import { cities } from "@/lib/cities";
import { guides } from "@/lib/guides";
import { PAGE_MIN_IN, hailNear, serviceAreaHail, stormDays } from "@/lib/hailHistory";

// Rendered per request so the page never ships empty from a build that has no
// database access (a container build carries no secrets). The hail data itself
// is still cached for 6 hours by the fetch in lib/hailHistory.ts.
export const dynamic = "force-dynamic";

// When the evergreen pages last had a real content change. Bump when copy
// changes site-wide; the weather-driven pages carry their own dates below.
const CONTENT_DATE = new Date("2026-12-07T12:00:00-06:00");
const SINCE = "2025-08-01T00:00:00Z";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = site.url;
  const coreRoutes = [
    "",
    "/about",
    "/standards",
    "/contact",
    "/roof-claim-check",
    "/free-inspection",
    "/schedule",
    "/roof-check",
    "/financing",
    "/careers",
    "/guides",
    "/service-areas",
  ];
  const legalRoutes = ["/agreement", "/privacy", "/terms"];
  const serviceRoutes = services.map((s) => `/${s.slug}`);

  const pages: MetadataRoute.Sitemap = [
    ...[...coreRoutes, ...serviceRoutes].map((path) => ({
      url: `${base}${path}`,
      lastModified: CONTENT_DATE,
      changeFrequency: "weekly" as const,
      priority: path === "" ? 1 : 0.8,
    })),
    ...guides.map((g) => ({
      url: `${base}/guides/${g.slug}`,
      lastModified: new Date(`${g.dateModified ?? g.datePublished}T12:00:00-06:00`),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    ...legalRoutes.map((path) => ({
      url: `${base}${path}`,
      lastModified: CONTENT_DATE,
      changeFrequency: "yearly" as const,
      priority: 0.3,
    })),
  ];

  // Pages whose content follows the weather. Their lastmod is the last storm
  // day that touched them, which is what actually changed, not "now".
  const reports = await serviceAreaHail(SINCE);
  const days = stormDays(reports);
  const latest = days[0] ? new Date(`${days[0].date}T23:59:00-06:00`) : CONTENT_DATE;
  const dayDate = (d?: string) => (d ? new Date(`${d}T23:59:00-06:00`) : CONTENT_DATE);

  const live: MetadataRoute.Sitemap = [
    { url: `${base}/hail-reports`, lastModified: latest, changeFrequency: "daily", priority: 0.9 },
    ...cities.flatMap((c) => {
      const h = hailNear(c, reports);
      const last = dayDate(h.last?.date);
      return [
        { url: `${base}/service-areas/${c.slug}`, lastModified: last > CONTENT_DATE ? last : CONTENT_DATE, changeFrequency: "weekly" as const, priority: 0.8 },
        { url: `${base}/hail-reports/city/${c.slug}`, lastModified: last, changeFrequency: "weekly" as const, priority: 0.7 },
      ];
    }),
    ...days
      .filter((d) => d.maxIn >= PAGE_MIN_IN)
      .map((d) => ({
        url: `${base}/hail-reports/${d.date}`,
        lastModified: dayDate(d.date),
        changeFrequency: "monthly" as const,
        priority: 0.6,
      })),
  ];

  return [...pages, ...live];
}
