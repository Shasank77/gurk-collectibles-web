import { freeShippingOver } from "@/lib/checkout";
import Link from "next/link";
import { browseHref, filterProducts, parseBrowse, priceBands } from "@/lib/browse";
import { ChipRow, Spotlight, SwipeGrid } from "@/components/SwipeRow";
import { categories, getProducts, getRecentlySold, getSales, slugOf, titleOf } from "@/lib/catalogue";
import { SaleBanner } from "@/components/SaleBadge";
import { site } from "@/lib/site";
import { FeaturedDeal } from "@/components/FeaturedDeal";
import { BuyerQuotes } from "@/components/BuyerQuotes";
import { featuredDeal } from "@/lib/featured";
import { isChristmasSeason } from "@/lib/delivery";
import { jsonLd } from "@/lib/jsonLd";

const reasons = [
  ["📸", "Honest pictures", "Official card and product images are shown on the store, clearly labelled. Real front and back photos and slab close-ups are available on request (or via our eBay store) before you buy."],
  ["💲", "Fair prices", "Priced from recent sold prices, not hype."],
  ["📦", "Packed properly", "Penny sleeve and top loader on every card. Tracked and insured on bigger orders."],
  ["👋", "A real person", "Run from Grafton NSW. Messages answered by the owner."],
];

const categoryIcon: Record<string, string> = { singles: "🃏", graded: "🏆", sealed: "📦", japanese: "🇯🇵", coins: "🪙", lots: "🎁" };

export const dynamic = "force-dynamic";

export default async function Home() {
  const [products, sales, sold] = await Promise.all([getProducts(), getSales(), getRecentlySold()]);
  const deal = featuredDeal(products);
  // Spotlight: the priciest items that have a photo, swiped through (never auto-rotating).
  const spotlight = products.filter((p) => p.images.length).sort((a, b) => (b.price ?? 0) - (a.price ?? 0)).slice(0, 6);
  // New arrivals: newest by the Sheet's Listed date (then SKU), leaving out what Top picks already shows.
  const shown = new Set(spotlight.map((p) => p.sku));
  const latest = filterProducts(products, { ...parseBrowse({}), sort: "newest" }).filter((p) => !shown.has(p.sku)).slice(0, 8);
  const trust = [
    `✓ ${site.ebayFeedback} on eBay`,
    `🚚 Free shipping over $${freeShippingOver()}`,
    "⚡ Posted within 2 business days",
    "🔒 Secure checkout by Stripe",
    "🛡️ Insured over $100",
  ];
  return (
    <div className="space-y-10 sm:space-y-14">
      <SaleBanner sales={sales} />
      <section className="relative overflow-hidden rounded-3xl glass px-5 pt-3 pb-5 sm:px-12 sm:py-12 flex flex-col gap-3 sm:gap-6">
        <div aria-hidden className="pointer-events-none absolute -top-32 -right-24 h-80 w-80 rounded-full bg-fuchsia-500/25 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-32 -left-24 h-80 w-80 rounded-full bg-cyan-400/15 blur-3xl" />
        <div className="relative max-w-3xl">
          <p className="hidden sm:inline-flex items-center gap-2 rounded-full glass px-3 py-1 text-xs text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> {site.ebayFeedback} on eBay · {site.ebayOrders} orders shipped
          </p>
          {/* Phones: cards first (above), then one short line and the buttons. The full pitch shows from tablet up. */}
          <h1 className="sm:mt-4 text-[1.7rem] leading-[1.1] sm:text-6xl sm:leading-[1.05] font-bold tracking-tight">
            Pokémon cards, <span className="holo-text">slabs and sealed</span>
            <span className="hidden sm:inline">, from an Aussie collector</span>.
          </h1>
          <p className="hidden sm:block mt-5 text-lg text-muted max-w-xl">
            Fair prices, honest condition notes and proper packing. Posted from Grafton NSW within 2 business days.
          </p>
          <div className="mt-4 sm:mt-8 grid grid-cols-2 sm:flex sm:flex-wrap gap-3">
            <Link prefetch={false} href="/shop" className="sm:hidden rounded-full bg-brand text-brand-ink px-6 py-3 font-medium text-center shadow-lg shadow-fuchsia-500/20">
              Shop now
            </Link>
            <Link prefetch={false} href="/shop/singles" className="hidden sm:inline-block rounded-full bg-brand text-brand-ink px-6 py-3 font-medium text-center shadow-lg shadow-fuchsia-500/20">
              Shop singles
            </Link>
            <Link prefetch={false} href="/shop/sealed" className="hidden sm:inline-block rounded-full glass px-6 py-3 font-medium text-center hover:border-brand">
              Shop sealed
            </Link>
            <Link prefetch={false} href="/gifts" className="rounded-full glass px-6 py-3 font-medium text-center hover:border-brand">
              🎁 Gift guide
            </Link>
            <Link prefetch={false} href="/we-buy" className="hidden sm:inline-block rounded-full px-6 py-3 font-medium text-muted hover:text-foreground">
              Sell your cards →
            </Link>
          </div>
        </div>
        {spotlight.length > 0 && (
          <div className="relative order-first sm:order-none">
            <p className="sr-only sm:not-sr-only text-xs uppercase tracking-widest text-muted">Top picks</p>
            <Spotlight products={spotlight} />
          </div>
        )}
      </section>

      <ChipRow label="Why shop here">
        {trust.map((t) => (
          <span key={t} className="snap-start shrink-0 rounded-full glass px-4 py-2 text-sm whitespace-nowrap">
            {t}
          </span>
        ))}
      </ChipRow>

      {deal && <FeaturedDeal deal={deal} />}

      <section className="space-y-4">
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Shop by category</h2>
        <ChipRow>
          {categories.map((c) => (
            <Link prefetch={false} key={c.slug} href={`/shop/${c.slug}`} className="snap-start shrink-0 w-36 sm:w-44 rounded-2xl glass holo-hover p-4">
              <p className="text-2xl" aria-hidden>
                {categoryIcon[c.slug] ?? "✨"}
              </p>
              <p className="font-medium mt-2">{c.name}</p>
              <p className="text-xs text-muted mt-1 line-clamp-2">{c.blurb}</p>
            </Link>
          ))}
        </ChipRow>
      </section>

      <section className="space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">New arrivals</h2>
          <Link prefetch={false} href={browseHref("/shop", { sort: "newest" })} className="text-sm text-brand">
            See all new →
          </Link>
        </div>
        <SwipeGrid products={latest} />
      </section>

      {sold.length >= 3 && (
        <section className="space-y-3" aria-labelledby="recently-sold">
          <h2 id="recently-sold" className="text-lg sm:text-xl font-semibold tracking-tight">Recently sold</h2>
          <ChipRow>
            {sold.map((p) => (
              <Link
                key={p.sku}
                prefetch={false}
                href={`/product/${slugOf(p)}`}
                className="snap-start shrink-0 rounded-full glass px-4 py-2 text-sm whitespace-nowrap text-muted hover:text-foreground"
              >
                ✓ {titleOf(p)}
              </Link>
            ))}
          </ChipRow>
          <p className="text-xs text-muted">Sold here and on eBay in the last 30 days. Tap one to see similar cards in stock.</p>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">{isChristmasSeason(new Date()) ? "🎄 Christmas gift ideas" : "🎁 Gift ideas"}</h2>
        <ChipRow>
          <Link prefetch={false} href="/gifts" className="snap-start shrink-0 rounded-full bg-brand text-brand-ink px-4 py-2 text-sm font-medium whitespace-nowrap">
            Gift guide
          </Link>
          {priceBands.map((b) => (
            <Link
              prefetch={false}
              key={b.label}
              href={browseHref("/shop", { min: b.min, max: b.max, sort: "price-asc" })}
              className="snap-start shrink-0 rounded-full glass holo-hover px-4 py-2 text-sm font-medium whitespace-nowrap"
            >
              {b.label}
            </Link>
          ))}
        </ChipRow>
      </section>

      <section>
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight mb-4">Why buy from Gurk</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
          {reasons.map(([icon, t, d]) => (
            <div key={t} className="rounded-2xl glass p-4">
              <p className="text-xl" aria-hidden>
                {icon}
              </p>
              <p className="font-medium mt-1">{t}</p>
              <p className="text-xs sm:text-sm text-muted mt-1">{d}</p>
            </div>
          ))}
        </div>
        <Link prefetch={false} href="/we-buy" className="mt-4 inline-block text-sm text-muted hover:text-foreground sm:hidden">
          Got cards to sell? Tell us what you have →
        </Link>
      </section>

      <BuyerQuotes />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd({
            "@context": "https://schema.org",
            "@type": "OnlineStore",
            name: site.name,
            url: site.url,
            description: site.tagline,
            address: { "@type": "PostalAddress", addressLocality: "Grafton", addressRegion: "NSW", addressCountry: "AU" },
            areaServed: "AU",
            logo: `${site.url}/og.jpg`,
            ...(site.abn && { taxID: site.abn }),
            ...(site.supportEmail && { email: site.supportEmail }),
            sameAs: [site.ebayUrl, `https://instagram.com/${site.instagram}`],
          }),
        }}
      />
    </div>
  );
}
