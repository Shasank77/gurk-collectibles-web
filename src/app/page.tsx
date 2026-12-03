import Link from "next/link";
import { ProductGrid } from "@/components/ProductCard";
import { categories, getProducts } from "@/lib/catalogue";
import { site } from "@/lib/site";

const reasons = [
  ["Real photos", "The exact card you'll get, front and back. Label close-ups on slabs."],
  ["Fair prices", "Priced from recent sold prices, not hype."],
  ["Packed properly", "Penny sleeve and top loader on every card. Tracked and insured on bigger orders."],
  ["A real person", "Run from Grafton NSW. Messages answered by the owner."],
];

export const dynamic = "force-dynamic";

export default async function Home() {
  const latest = (await getProducts()).slice(0, 8);
  return (
    <div className="space-y-14">
      <section className="rounded-2xl bg-surface border border-border px-6 py-12 sm:px-12">
        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight max-w-3xl">{site.tagline}</h1>
        <p className="mt-4 text-lg text-muted max-w-2xl">
          Singles, graded slabs and sealed product, shipped Australia-wide from Grafton. Every order dispatched within 2 business days.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/shop/singles" className="rounded-full bg-brand text-brand-ink px-5 py-2.5 font-medium">Shop singles</Link>
          <Link href="/shop/sealed" className="rounded-full border border-border px-5 py-2.5 font-medium hover:border-brand">Shop sealed</Link>
          <Link href="/we-buy" className="rounded-full border border-border px-5 py-2.5 font-medium hover:border-brand">Sell us your collection</Link>
        </div>
        <ul className="mt-10 grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
          <li><strong className="block">{site.ebayFeedback}</strong><span className="text-muted">on eBay</span></li>
          <li><strong className="block">{site.ebayOrders} orders</strong><span className="text-muted">shipped</span></li>
          <li><strong className="block">Australian business</strong><span className="text-muted">Prices include GST</span></li>
          <li><strong className="block">Tracked postage</strong><span className="text-muted">on orders over $20</span></li>
        </ul>
      </section>

      <section>
        <h2 className="text-2xl font-semibold mb-4">Shop by category</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {categories.map((c) => (
            <Link key={c.slug} href={`/shop/${c.slug}`} className="rounded-xl border border-border bg-surface p-4 hover:border-brand">
              <p className="font-medium">{c.name}</p>
              <p className="text-xs text-muted mt-1">{c.blurb}</p>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <div className="flex items-baseline justify-between mb-4">
          <h2 className="text-2xl font-semibold">Featured</h2>
          <Link href="/shop" className="text-sm hover:text-brand">See everything</Link>
        </div>
        <ProductGrid products={latest} />
      </section>

      <section>
        <h2 className="text-2xl font-semibold mb-4">Why buy from Gurk</h2>
        <div className="grid sm:grid-cols-4 gap-4">
          {reasons.map(([t, d]) => (
            <div key={t} className="rounded-xl border border-border bg-surface p-4">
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
