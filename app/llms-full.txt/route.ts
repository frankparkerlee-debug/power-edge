import { site } from "@/lib/site";
import { services } from "@/lib/services";
import { serviceContent } from "@/lib/serviceContent";
import { cities } from "@/lib/cities";
import { guides } from "@/lib/guides";

/**
 * llms-full.txt: the whole public knowledge base in one plain-text file, for
 * answer engines that fetch it. Generated from the same data the pages render
 * from, so it cannot drift from the site. Hail data is left out on purpose: it
 * changes every storm and lives at /hail-reports, which is linked below.
 */
export const dynamic = "force-static";

const line = (s: string) => s.replace(/\s+/g, " ").trim();

export async function GET() {
  const updated = guides
    .map((g) => g.dateModified ?? g.datePublished)
    .sort()
    .at(-1);

  const out: string[] = [];
  out.push(`# ${site.legalName}: full text for answer engines`);
  out.push("");
  out.push(`> Storm and hail roof restoration across ${site.serviceArea}. Free documented inspections with an honest written verdict, claim or no claim. Last content update: ${updated}.`);
  out.push("");
  out.push("## Facts");
  out.push(`- Legal entity: ${site.legalEntity}. Trading name: ${site.legalName}.`);
  out.push(`- Website: ${site.url}. Phone: ${site.phone}. Email: ${site.email}.`);
  out.push(`- Service area: ${site.serviceArea}. Counties: Tarrant, Dallas, Denton, Collin, Parker, Johnson, Wise, Rockwall, Ellis, Kaufman and Hunt.`);
  out.push(`- Liability coverage: ${site.liabilityCoverage}. Workmanship: ${site.workmanshipGuarantee}, in writing.`);
  out.push(`- Google rating: ${site.googleRating} across ${site.googleReviewCount} reviews (${site.googleReviewsUrl}).`);
  out.push("- Instagram: https://www.instagram.com/power.edgetx");
  out.push("- Texas does not license roofers, so PowerEdge does not claim to be a licensed roofer.");
  out.push("- Deductible financing is in house: 4 monthly payments or 12 monthly payments, both at 0% interest, from as little as $250 down, subject to approval. PowerEdge is the lender; there is no third-party loan. The homeowner always pays the full deductible over time. Waiving a deductible is an offense in Texas and PowerEdge does not do it.");
  out.push("- PowerEdge does not file or negotiate insurance claims (Texas Insurance Code 4102.163). The homeowner files; PowerEdge documents the damage and meets the adjuster.");
  out.push("- Roof systems installed: GAF and Owens Corning asphalt shingles, Class 4 impact-resistant (UL 2218) lines on request; standing seam metal and TPO flat roofs on commercial buildings.");
  out.push("- Not offered: solar, electrical work.");
  out.push("");
  out.push("## Services");
  for (const s of services) {
    out.push(`### ${s.title} (${site.url}/${s.slug})`);
    out.push(line(s.blurb));
    for (const b of s.bullets) out.push(`- ${line(b)}`);
    const c = serviceContent[s.slug];
    if (c?.faqs?.length) {
      for (const f of c.faqs) {
        out.push(`Q: ${line(f.q)}`);
        out.push(`A: ${line(f.a)}`);
      }
    }
    out.push("");
  }
  out.push("## Service areas");
  out.push(`Hub: ${site.url}/service-areas. One page per city, each with the hail reported within 10 miles in the last 12 months.`);
  for (const c of cities) {
    out.push(`- ${c.name}, TX (${c.county}): ${site.url}/service-areas/${c.slug}. Hail history: ${site.url}/hail-reports/city/${c.slug}`);
  }
  out.push("");
  out.push("## Hail data");
  out.push(`- DFW hail reports, every storm day since August 2025 from National Weather Service local storm reports, by county and city, updated automatically: ${site.url}/hail-reports`);
  out.push(`- One page per storm day with hail of 1 inch or larger: ${site.url}/hail-reports/YYYY-MM-DD`);
  out.push(`- Free address check against the hail record: ${site.url}/roof-claim-check`);
  out.push("");
  out.push("## Guides");
  for (const g of guides) {
    out.push(`### ${g.h1}`);
    out.push(`URL: ${site.url}/guides/${g.slug}. Published ${g.datePublished}${g.dateModified ? `, updated ${g.dateModified}` : ""}.`);
    out.push(line(g.intro));
    for (const sec of g.sections) {
      out.push("");
      out.push(`#### ${sec.h}`);
      for (const p of sec.p) out.push(line(p));
      if (sec.bullets) for (const b of sec.bullets) out.push(`- ${line(b)}`);
      if (sec.table) {
        if (sec.table.caption) out.push(`Table: ${sec.table.caption}`);
        out.push(`| ${sec.table.head.join(" | ")} |`);
        out.push(`| ${sec.table.head.map(() => "---").join(" | ")} |`);
        for (const r of sec.table.rows) out.push(`| ${r.join(" | ")} |`);
      }
    }
    if (g.faqs.length) {
      out.push("");
      for (const f of g.faqs) {
        out.push(`Q: ${line(f.q)}`);
        out.push(`A: ${line(f.a)}`);
      }
    }
    if (g.sources?.length) {
      out.push("");
      out.push("Sources:");
      for (const x of g.sources) out.push(`- ${x.label}: ${x.url}`);
    }
    out.push("");
  }
  out.push("## Key pages");
  out.push(`- Book a free inspection: ${site.url}/schedule`);
  out.push(`- Deductible and roof financing: ${site.url}/financing`);
  out.push(`- About the team: ${site.url}/about`);
  out.push(`- Short brief: ${site.url}/llms.txt`);

  return new Response(out.join("\n") + "\n", {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" },
  });
}
