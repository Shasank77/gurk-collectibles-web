import Link from "next/link";
import { ProductGrid, ProductImage } from "@/components/ProductCard";
import { categories, categoryOf, type Product } from "@/lib/catalogue";
import { site } from "@/lib/site";

/**
 * Page for an item that has sold: old links, Google results and shared posts land here instead of a 404, and get
 * pointed to similar cards that are in stock (kept out of search results with noindex).
 */
export function SoldItem({ p, similar }: { p: Product; similar: Product[] }) {
  const cat = categories.find((c) => c.slug === categoryOf(p));
  const name = [p.name, p.number].filter(Boolean).join(" ");
  return (
    <div className="space-y-8">
      <div className="grid sm:grid-cols-[200px_1fr] gap-6 items-start">
        <div className="max-w-[200px] opacity-60 grayscale">
          <ProductImage product={p} />
        </div>
        <div className="space-y-3">
          <p className="inline-block rounded-full border border-border px-3 py-1 text-xs uppercase tracking-wide text-muted">Sold</p>
          <h1 className="text-3xl font-bold">{name}</h1>
          {p.set && <p className="text-muted">{p.set}</p>}
          <p>This one has found a new home. Here are similar cards that are still available.</p>
          <p className="text-sm text-muted">Want one like it? Send us a note and we&apos;ll let you know if we get another. No promises, but we do look.</p>
          <div className="flex flex-wrap gap-3">
            {cat && (
              <Link prefetch={false} href={`/shop/${cat.slug}`} className="rounded-full bg-brand text-brand-ink px-5 py-2 font-medium">
                Browse {cat.name.toLowerCase()}
              </Link>
            )}
            <a href={notifyHref(name, p.sku)} className="rounded-full border border-border px-5 py-2 font-medium hover:border-brand">
              🔔 Tell me if another comes in
            </a>
          </div>
        </div>
      </div>
      {similar.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-2xl font-bold">Similar cards in stock</h2>
          <ProductGrid products={similar} />
        </section>
      )}
    </div>
  );
}

/** Pre-filled email asking to hear about another copy; Instagram DM when no support email is set. */
function notifyHref(name: string, sku: string): string {
  if (!site.supportEmail) return `https://ig.me/m/${site.instagram}`;
  const subject = `Notify me: ${name}`;
  const body = `Hi, please let me know if you get another ${name} (sold item ${sku}).\n\nCondition I'm after: \nBudget: `;
  return `mailto:${site.supportEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
