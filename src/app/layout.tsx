import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { AddedPanel, PhoneTabBar } from "@/components/PhoneBar";
import { PageViews } from "@/components/Analytics";
import { site } from "@/lib/site";
import { ldJson, websiteMarkup } from "@/lib/structuredData";
import { STOCK_IMAGE_HOSTS } from "@/lib/images";
import "./globals.css";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

// Google Merchant Center site verification (HTML tag method).
const GOOGLE_MERCHANT_VERIFICATION = "Nb2ys9dH1WgHAVVnjkiNXt6g1Ji-6qBDzyoGd4-HVWE";

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.name} | Pokémon cards and sealed product, Australia`, template: `%s | ${site.name}` },
  description:
    "Pokémon singles, graded slabs and sealed product from an Australian seller in Grafton NSW. 100% positive eBay feedback, prices include GST, shipped Australia-wide.",
  openGraph: { siteName: site.name, locale: "en_AU", type: "website", images: [{ url: "/og.jpg", width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image", images: ["/og.jpg"] },
  // Search Console / Bing verification tokens, set once you've added the site there.
  verification: {
    // Merchant Center token (Dec 2026) is always served; GOOGLE_SITE_VERIFICATION can add a Search Console one.
    google: [GOOGLE_MERCHANT_VERIFICATION, process.env.GOOGLE_SITE_VERIFICATION].filter(
      (v, i, all): v is string => !!v && all.indexOf(v) === i,
    ),
    other: process.env.BING_SITE_VERIFICATION ? { "msvalidate.01": process.env.BING_SITE_VERIFICATION } : undefined,
  },
  // Keep search engines out until launch (rulebook C6).
  robots: site.live ? undefined : { index: false, follow: false },
};

// Dark browser chrome on phones to match the site.
export const viewport: Viewport = { themeColor: "#0a0a12", colorScheme: "dark" };

// Render per request so the header (cart link, banners) follows CHECKOUT_OPEN without a rebuild.
export const dynamic = "force-dynamic";

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Most card pictures are official images from these hosts: open the connection while the HTML is still
  // arriving, instead of after the browser finds the first <img>. Saves a DNS + TLS round trip on phones.
  return (
    <html lang="en-AU">
      <head>
        {STOCK_IMAGE_HOSTS.map((host) => (
          <link key={host} rel="preconnect" href={host} />
        ))}
      </head>
      <body className={`${geist.variable} font-sans antialiased min-h-screen flex flex-col pb-[calc(3.5rem+env(safe-area-inset-bottom))] sm:pb-0`}>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[70] focus:rounded-full focus:bg-brand focus:text-brand-ink focus:px-4 focus:py-2">
          Skip to content
        </a>
        <Header />
        <main id="main" className="flex-1 w-full max-w-6xl mx-auto px-4 py-8">{children}</main>
        <Footer />
        <PhoneTabBar cart={site.checkoutOpen} />
        {site.checkoutOpen && <AddedPanel />}
        <PageViews />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(websiteMarkup()) }} />
      </body>
    </html>
  );
}
