import { site } from "@/lib/site";
import { cities } from "@/lib/cities";
import { services } from "@/lib/services";

/**
 * Site-wide structured data (JSON-LD), rendered once in the root layout.
 *
 * One @graph with two nodes:
 *  - the business (RoofingContractor, a HomeAndConstructionBusiness) carrying
 *    NAP, areaServed and the service catalog, with a stable @id that every
 *    page-level Service / Article / BreadcrumbList node can point at;
 *  - the WebSite node that names the site and its publisher.
 *
 * No aggregateRating here on purpose: Google's review-snippet policy treats a
 * business marking up its own Google rating as self-serving and ignores it,
 * and the number drifts from the live profile. The rating stays in visible
 * copy, where it is read from the profile people can click through to.
 */
export const BUSINESS_ID = `${site.url}/#business`;
export const WEBSITE_ID = `${site.url}/#website`;
export const DEFAULT_IMAGE = `${site.url}/brand/og-default.png`;

export function Schema() {
  const logo = `${site.url}/brand/poweredge-icon.png`;
  const business = {
    "@type": ["RoofingContractor", "HomeAndConstructionBusiness"],
    "@id": BUSINESS_ID,
    name: site.legalName,
    alternateName: ["PowerEdge", "PowerEdge Texas"],
    legalName: site.legalEntity,
    url: site.url,
    logo,
    image: [DEFAULT_IMAGE, logo],
    telephone: site.phone,
    email: site.email,
    priceRange: "$$",
    description:
      "Storm-first roofing company serving North Texas and the Dallas–Fort Worth metroplex: roof repair, replacement, and hail/storm insurance-claim documentation, with in-house deductible financing and an honest verdict in writing on every inspection.",
    // Counties first, then the cities we have pages for. Stating the counties
    // is how an engine answers "do they cover Weatherford" when there is no
    // Weatherford page. These are the 11 counties the storm engine already
    // ingests, so the claim matches what we can actually act on.
    areaServed: [
      ...[
        "Tarrant", "Dallas", "Denton", "Collin", "Parker", "Johnson",
        "Wise", "Rockwall", "Ellis", "Kaufman", "Hunt",
      ].map((c) => ({ "@type": "AdministrativeArea", name: `${c} County, TX` })),
      ...cities.map((c) => ({
        "@type": "City",
        name: `${c.name}, TX`,
        url: `${site.url}/service-areas/${c.slug}`,
      })),
    ],
    // City-level only until Parker confirms the street address the Google
    // profile shows (5606 SMU Blvd) is the one we want published. The
    // mailing address in lib/site.ts is a PO Box and is not a place of business.
    address: {
      "@type": "PostalAddress",
      addressLocality: "Dallas",
      addressRegion: "TX",
      postalCode: "75206",
      addressCountry: "US",
    },
    // Entity resolution: sameAs ties this markup to the profiles that engines
    // already know. Google profile confirmed 2026-11-09 (kgmid /g/11w7qkc808);
    // Instagram confirmed 2026-12-07. Yelp and Angi profiles exist but still
    // describe an electrician with a different phone number; add them once
    // Parker has corrected them so we do not vouch for wrong NAP.
    sameAs: [site.googleReviewsUrl as string, "https://www.instagram.com/power.edgetx"],
    hasMap: site.googleReviewsUrl,
    // Actual business location from the verified Google profile, not a
    // downtown-Dallas centroid. Local ranking keys off proximity.
    geo: {
      "@type": "GeoCoordinates",
      latitude: 32.8408977,
      longitude: -96.7722327,
    },
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: [
          "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday",
        ],
        opens: "07:00",
        closes: "19:00",
      },
    ],
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "Roofing & home repair services",
      itemListElement: [
        ...services.map((s) => s.title),
        // Roof systems we install (Parker 11/17): named so an engine can match
        // "who installs Class 4 shingles in Plano" to us.
        "GAF and Owens Corning asphalt shingle roof replacement",
        "Class 4 impact-resistant shingle roofs",
        "Commercial standing seam metal roofing",
        "Commercial TPO flat roofing",
        "In-house roof deductible financing, 4 or 12 monthly payments at 0% interest",
      ].map((name) => ({
        "@type": "Offer",
        itemOffered: { "@type": "Service", name, areaServed: site.serviceArea },
        // The written workmanship guarantee (agreement clause 7) on the roof
        // replacement offers only; it does not cover repairs or exterior work.
        ...(/roof replacement|roofing repair & replacement/i.test(name)
          ? {
              warranty: {
                "@type": "WarrantyPromise",
                durationOfWarranty: { "@type": "QuantitativeValue", value: 1, unitCode: "ANN" },
                description: `${site.workmanshipGuarantee}, in writing, in the agreement`,
              },
            }
          : {}),
      })),
    },
    knowsAbout: [
      "Roof replacement",
      "Roof repair",
      "Class 4 impact-resistant shingles",
      "Hail-resistant roofing materials",
      "Roof systems: underlayment, ventilation and flashing",
      "Standing seam metal roofing",
      "TPO flat roofing",
      "Hail damage roof insurance claims",
      "Storm damage restoration",
      "In-house roof deductible financing",
      "Commercial roofing",
      "Siding repair and replacement",
      "Gutter and fascia replacement",
      "Fence repair and replacement",
      "Dallas–Fort Worth hail reports",
    ],
  };

  const website = {
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    name: site.legalName,
    alternateName: "PowerEdge",
    url: site.url,
    inLanguage: "en-US",
    publisher: { "@id": BUSINESS_ID },
  };

  const data = { "@context": "https://schema.org", "@graph": [business, website] };

  return (
    <script
      type="application/ld+json"
      // eslint-disable-next-line react/no-danger
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}

/** BreadcrumbList JSON-LD for a page. `trail` ends with the current page. */
export function Breadcrumbs({ trail }: { trail: { name: string; path: string }[] }) {
  const data = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Home", path: "" }, ...trail].map((x, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: x.name,
      item: `${site.url}${x.path}`,
    })),
  };
  return (
    <script
      type="application/ld+json"
      // eslint-disable-next-line react/no-danger
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}

/** Service JSON-LD for a service page, pointing at the site-wide business node. */
export function ServiceSchema({
  name,
  serviceType,
  description,
  path,
}: {
  name: string;
  serviceType: string;
  description: string;
  path: string;
}) {
  const data = {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": `${site.url}${path}#service`,
    name,
    serviceType,
    description,
    url: `${site.url}${path}`,
    provider: { "@id": BUSINESS_ID },
    areaServed: { "@type": "Place", name: site.serviceArea },
    availableChannel: {
      "@type": "ServiceChannel",
      serviceUrl: `${site.url}/schedule`,
      servicePhone: { "@type": "ContactPoint", telephone: site.phone, contactType: "customer service" },
    },
  };
  return (
    <script
      type="application/ld+json"
      // eslint-disable-next-line react/no-danger
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
