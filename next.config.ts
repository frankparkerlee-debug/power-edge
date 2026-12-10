import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A self-contained server (.next/standalone) for the AWS container image,
  // switched on only by the Dockerfile (NEXT_OUTPUT=standalone). Render keeps
  // building and running exactly as before with `npm start`.
  ...(process.env.NEXT_OUTPUT === "standalone" ? { output: "standalone" as const } : {}),
  async redirects() {
    return [
      // One canonical host. www never resolved to a separate site, but a
      // request that reaches us on it should land on the apex, not duplicate it.
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.poweredgetx.com" }],
        destination: "https://poweredgetx.com/:path*",
        permanent: true,
      },
      // SMS terms were consolidated into the main Terms & Conditions.
      { source: "/sms-terms", destination: "/terms", permanent: true },
      // Residential electrical retired as a standalone service — electrical now
      // lives inside the commercial offering.
      { source: "/electrical", destination: "/commercial", permanent: true },
      // Storm check + roof estimate merged into one binary eligibility tool.
      { source: "/storm-check", destination: "/roof-claim-check", permanent: true },
      { source: "/roof-estimate", destination: "/roof-claim-check", permanent: true },
      // The standalone solar page went with the solar business. Google was still
      // recrawling the 404 in December 2026; roofing is the nearest live page.
      { source: "/solar", destination: "/roofing", permanent: true },
    ];
  },
};

export default nextConfig;
