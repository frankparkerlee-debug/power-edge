import type { Metadata } from "next";
import { Archivo, Inter } from "next/font/google";
import "./globals.css";
import { Schema } from "@/components/Schema";
import { SiteChrome } from "@/components/SiteChrome";
import { site } from "@/lib/site";

const archivo = Archivo({
  subsets: ["latin"],
  variable: "--font-archivo",
  weight: ["600", "700", "800", "900"],
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: "DFW Roofing & Storm Restoration | PowerEdge",
    template: `%s | ${site.name}`,
  },
  description:
    `Insurance-first storm & hail roof restoration across Dallas–Fort Worth. Free inspections, an honest verdict in writing, and one insured, accountable team you can actually verify.`,
  openGraph: {
    title: `${site.legalName} | Storm Roof Restoration, Verified`,
    description:
      "The insurance-first DFW roof team you can actually verify, free inspections, an honest verdict in writing, insured and accountable.",
    url: site.url,
    siteName: site.name,
    type: "website",
    locale: "en_US",
    images: [
      {
        url: "/brand/og-default.png",
        width: 1200,
        height: 630,
        alt: "PowerEdge Roofing & Home Repair, Dallas–Fort Worth storm roof restoration",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${site.legalName} | Storm Roof Restoration, Verified`,
    description:
      "The insurance-first DFW roof team you can actually verify, free inspections, an honest verdict in writing, insured and accountable.",
    images: ["/brand/og-default.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${archivo.variable} ${inter.variable}`}>
      <body className="min-h-screen flex flex-col pb-14 lg:pb-0">
        <Schema />
        <SiteChrome>{children}</SiteChrome>
      </body>
    </html>
  );
}
