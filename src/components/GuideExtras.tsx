import Link from "next/link";
import { ProductGrid } from "@/components/ProductCard";
import { categories, getProductsIn } from "@/lib/catalogue";
import { guideAuthor, guideBy, guideDate, type GuideSlug } from "@/lib/guides";

export { guideAuthor };

/** "By Shasank Ghimire · Published 17 December 2026" (plus "Updated …" once a guide is edited). */
export function GuideByline({ slug }: { slug: GuideSlug }) {
  const g = guideBy(slug);
  return (
    <p className="text-sm text-muted">
      By <Link prefetch={false} href={guideAuthor.url}>{guideAuthor.name}</Link> · Published{" "}
      <time dateTime={g.published}>{guideDate(g.published)}</time>
      {g.updated !== g.published && (
        <>
          {" "}
          · Updated <time dateTime={g.updated}>{guideDate(g.updated)}</time>
        </>
      )}
    </p>
  );
}

/** A few items from the guide's matching category, or the sell-your-cards link for the selling guide. */
export async function GuideProducts({ slug }: { slug: GuideSlug }) {
  const g = guideBy(slug);
  if (g.shop === "we-buy") {
    return (
      <section className="max-w-2xl rounded-xl glass p-5 space-y-2">
        <h2 className="text-xl font-semibold">Ready to sell?</h2>
        <p className="text-muted">Send us a list or photos and we&apos;ll make you an offer for the whole collection.</p>
        <Link prefetch={false} href="/we-buy" className="inline-block font-medium text-brand hover:underline">
          Get an offer for your cards →
        </Link>
      </section>
    );
  }
  const cat = categories.find((c) => c.slug === g.shop);
  let items: Awaited<ReturnType<typeof getProductsIn>> = [];
  try {
    items = (await getProductsIn(g.shop)).filter((p) => p.price !== null).slice(0, 4);
  } catch {
    return null; // The Sheet is unreachable: the guide still shows, just without products.
  }
  if (!cat || items.length === 0) return null;
  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-xl font-semibold">Shop {cat.name.toLowerCase()}</h2>
        <Link prefetch={false} href={`/shop/${cat.slug}`} className="text-sm text-brand hover:underline">
          See all →
        </Link>
      </div>
      <ProductGrid products={items} />
    </section>
  );
}
