import Link from "next/link";
import { ProductGrid } from "@/components/ProductCard";
import { getProducts } from "@/lib/catalogue";

export const metadata = { title: "Page not found", robots: { index: false } };

/** Lost visitors get a search box and a few cards in stock instead of a dead end. */
export default async function NotFound() {
  const picks = (await getProducts().catch(() => [])).filter((p) => p.price !== null && p.images.length).slice(0, 4);
  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <p className="text-sm text-muted">Error 404</p>
        <h1 className="text-3xl font-bold">That page has wandered off</h1>
        <p className="text-muted">The link may be old, or the item may have sold. Try a search, or browse what&apos;s in stock.</p>
        <form action="/shop" role="search" className="flex flex-wrap gap-2 max-w-lg">
          <input
            name="q"
            type="search"
            placeholder="Search: Charizard, 151, PSA…"
            aria-label="Search the shop"
            className="flex-1 min-w-48 rounded-full border border-border bg-surface px-4 py-2 text-base"
          />
          <button className="rounded-full bg-brand text-brand-ink px-5 py-2 text-sm font-medium">Search</button>
        </form>
        <p className="text-sm">
          <Link prefetch={false} href="/shop" className="underline hover:text-brand">Shop</Link> ·{" "}
          <Link prefetch={false} href="/gifts" className="underline hover:text-brand">Gift guide</Link> ·{" "}
          <Link prefetch={false} href="/contact" className="underline hover:text-brand">Contact us</Link>
        </p>
      </div>
      {picks.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-2xl font-bold">In stock now</h2>
          <ProductGrid products={picks} />
        </section>
      )}
    </div>
  );
}
