import { freeShippingOver } from "@/lib/checkout";
import Link from "next/link";
import { browseHref, priceBands } from "@/lib/browse";
import { ProductGrid, ProductImage } from "@/components/ProductCard";
import { formatAUD } from "@/lib/money";
import { categories, getProducts, getSales, slugOf } from "@/lib/catalogue";
import { SaleBanner } from "@/components/SaleBadge";
import { site } from "@/lib/site";
import { FeaturedDeal } from "@/components/FeaturedDeal";
import { featuredDeal } from "@/lib/featured";

const reasons = [
  ["Honest pictures", "Real photos of graded and higher-value items, label close-ups on slabs. Other cards show the official image, clearly labelled."],
  ["Fair prices", "Priced from recent sold prices, not hype."],
  ["Packed properly", "Penny sleeve and top loader on every card. Tracked and insured on bigger orders."],
  ["A real person", "Run from Grafton NSW. Messages answered by the owner."],
];

export const dynamic = "force-dynamic";

export default async function Home() {
  const [products, sales] = await Promise.all([getProducts(), getSales()]);
  const latest = products.slice(0, 8);
  const deal = featuredDeal(products);
  // Hero: the priciest item that has a photo.
  const hero = products.filter((p) => p.images.length).sort((a, b) => (b.price ?? 0) - (a.price ?? 0))[0];
  return (
    <div className="space-y-14">
      <SaleBanner sales={sales} />
      <section className="relative overflow-hidden rounded-3xl glass px-6 py-10 sm:px-12 sm:py-14 grid gap-10 md:grid-cols-[1.3fr_1fr] items-center">
        <div aria-hidden className="pointer-events-none absolute -top-32 -right-24 h-80 w-80 rounded-full bg-fuchsia-500/25 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-32 -left-24 h-80 w-80 rounded-full bg-cyan-400/15 blur-3xl" />
        <div className="relative">
          <p className="inline-flex items-center gap-2 rounded-full glass px-3 py-1 text-xs text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> {site.ebayFeedback} on eBay · {site.ebayOrders} orders shipped
          </p>
          <h1 className="mt-5 text-4xl sm:text-6xl font-bold tracking-tight leading-[1.05]">
            Pokémon cards, <span className="holo-text">slabs and sealed</span>, from an Aussie collector.
          </h1>
          <p className="mt-5 text-lg text-muted max-w-xl">
            Fair prices, honest condition notes and proper packing. Shipped Australia-wide from Grafton NSW within 2 business days.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link prefetch={false} href="/shop/singles" className="rounded-full bg-brand text-brand-ink px-6 py-3 font-medium shadow-lg shadow-fuchsia-500/20">Shop singles</Link>
            <Link prefetch={false} href="/shop/sealed" className="rounded-full glass px-6 py-3 font-medium hover:border-brand">Shop sealed</Link>
            <Link prefetch={false} href="/gifts" className="rounded-full glass px-6 py-3 font-medium hover:border-brand">🎁 Gift guide</Link>
            <Link prefetch={false} href="/we-buy" className="rounded-full px-6 py-3 font-medium text-muted hover:text-foreground">Sell us your collection →</Link>
          </div>
        </div>
        {hero ? (
          <Link prefetch={false} href={`/product/${slugOf(hero)}`} className="relative mx-auto w-56 sm:w-64 group">
            <div aria-hidden className="absolute inset-0 -z-10 rounded-3xl blur-2xl opacity-70" style={{ backgroundImage: "var(--holo)" }} />
            <div className="rounded-2xl glass p-3 rotate-3 group-hover:rotate-0 transition-transform duration-300">
              <ProductImage product={hero} large eager />
              <div className="mt-3 flex items-center justify-between gap-2">
                <p className="text-sm font-medium line-clamp-1">{hero.name}</p>
                {hero.price !== null && (
                  <span className="shrink-0 rounded-full bg-accent/15 text-accent px-2.5 py-0.5 text-sm font-semibold">{formatAUD(hero.price)}</span>
                )}
              </div>
            </div>
          </Link>
        ) : (
          <ul className="relative grid grid-cols-2 gap-3 text-sm">
            {["Prices include GST", `Free shipping over $${freeShippingOver()}`, "Insured over $100", "Owner-run"].map((t) => (
              <li key={t} className="rounded-2xl glass p-4 font-medium">{t}</li>
            ))}
          </ul>
        )}
      </section>

      {deal && <FeaturedDeal deal={deal} />}

      <section className="space-y-3">
        <h2 className="text-2xl font-bold">Christmas gift ideas</h2>
        <div className="flex flex-wrap gap-2">
          {priceBands.map((b) => (
            <Link prefetch={false} key={b.label} href={browseHref("/shop", { min: b.min, max: b.max, sort: "price-asc" })} className="rounded-full glass holo-hover px-4 py-2 text-sm font-medium">
              {b.label}
            </Link>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight mb-5">Shop by category</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {categories.map((c) => (
            <Link prefetch={false} key={c.slug} href={`/shop/${c.slug}`} className="rounded-2xl glass holo-hover p-4">
              <p className="font-medium">{c.name}</p>
              <p className="text-xs text-muted mt-1">{c.blurb}</p>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <div className="flex items-baseline justify-between mb-4">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Featured</h2>
          <Link prefetch={false} href="/shop" className="text-sm hover:text-brand">See everything</Link>
        </div>
        <ProductGrid products={latest} />
      </section>

      <section>
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight mb-5">Why buy from Gurk</h2>
        <div className="grid sm:grid-cols-4 gap-4">
          {reasons.map(([t, d]) => (
            <div key={t} className="rounded-2xl glass p-4">
              <p className="font-medium">{t}</p>
              <p className="text-sm text-muted mt-1">{d}</p>
            </div>
          ))}
        </div>
      </section>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "OnlineStore",
            name: site.name,
            url: site.url,
            description: site.tagline,
            address: { "@type": "PostalAddress", addressLocality: "Grafton", addressRegion: "NSW", addressCountry: "AU" },
            sameAs: [site.ebayUrl, `https://instagram.com/${site.instagram}`],
          }),
        }}
      />
    </div>
  );
}
