import Link from "next/link";
import { ProductGrid } from "@/components/ProductCard";
import { browseHref, filterProducts, LANGS, paginate, priceBands, type Browse } from "@/lib/browse";
import type { Product } from "@/lib/catalogue";
import { CARD_CONDITIONS, conditionGroup } from "@/lib/conditions";
import { site } from "@/lib/site";

const chip = "rounded-full border px-3 py-1.5 text-sm whitespace-nowrap";

/** Search box, sort, gift price bands, results and pages. Works without JavaScript (a plain GET form). */
export function ShopBrowser({ base, products, browse }: { base: string; products: Product[]; browse: Browse }) {
  const found = filterProducts(products, browse);
  const { items, page, pages } = paginate(found, browse.page);
  const filtered = !!browse.q || browse.min !== null || browse.max !== null || !!browse.cond || !!browse.lang;
  // Condition chips only where raw cards are listed (not on sealed or coins pages).
  const hasRaw = products.some((p) => conditionGroup(p.condition));
  // English / Japanese chips only where both are listed (the whole shop, not the Japanese or coins pages).
  const bothLangs = products.some((p) => p.language === "Japanese") && products.some((p) => p.language === "English" && !/coin|banknote/i.test(p.type));

  return (
    <div className="space-y-4">
      <form action={base} className="flex flex-wrap gap-2" role="search">
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={browse.q}
          placeholder="Search: Charizard, 151, PSA…"
          aria-label="Search the shop"
          className="flex-1 min-w-48 rounded-full border border-border bg-surface px-4 py-2 text-base"
        />
        <select name="sort" defaultValue={browse.sort} aria-label="Sort" className="rounded-full border border-border bg-surface px-3 py-2 text-sm">
          <option value="price-desc">Price: high to low</option>
          <option value="price-asc">Price: low to high</option>
          <option value="name">Name A to Z</option>
        </select>
        {browse.min !== null && <input type="hidden" name="min" value={browse.min} />}
        {browse.max !== null && <input type="hidden" name="max" value={browse.max} />}
        {browse.cond && <input type="hidden" name="cond" value={browse.cond.toLowerCase().replace(/\s+/g, "-")} />}
        {browse.lang && <input type="hidden" name="lang" value={LANGS.find((l) => l.lang === browse.lang)!.slug} />}
        <button className="rounded-full bg-brand text-brand-ink px-5 py-2 text-sm font-medium">Search</button>
      </form>

      {bothLangs && (
        <div className="-mx-4 px-4 flex gap-2 overflow-x-auto [scrollbar-width:none]" aria-label="Card language">
          {LANGS.map(({ lang, label }) => {
            const active = browse.lang === lang;
            return (
              <Link prefetch={false}
                key={lang}
                href={browseHref(base, { ...browse, lang: active ? null : lang, page: 1 })}
                className={`${chip} font-medium ${active ? "border-brand text-brand" : "border-border hover:border-brand"}`}
                aria-current={active || undefined}
              >
                {label} Pokémon
              </Link>
            );
          })}
        </div>
      )}

      <div className="-mx-4 px-4 flex gap-2 overflow-x-auto [scrollbar-width:none]">
        {priceBands.map((band) => {
          const active = browse.min === band.min && browse.max === band.max;
          return (
            <Link prefetch={false}
              key={band.label}
              href={browseHref(base, { ...browse, min: active ? null : band.min, max: active ? null : band.max, page: 1 })}
              className={`${chip} ${active ? "border-brand text-brand" : "border-border hover:border-brand"}`}
              aria-current={active || undefined}
            >
              {band.label}
            </Link>
          );
        })}
      </div>

      {hasRaw && (
        <div className="-mx-4 px-4 flex gap-2 overflow-x-auto [scrollbar-width:none]" aria-label="Card condition">
          {CARD_CONDITIONS.map((c) => {
            const active = browse.cond === c;
            return (
              <Link prefetch={false}
                key={c}
                href={browseHref(base, { ...browse, cond: active ? null : c, page: 1 })}
                className={`${chip} ${active ? "border-brand text-brand" : "border-border hover:border-brand"}`}
                aria-current={active || undefined}
              >
                {c}
              </Link>
            );
          })}
        </div>
      )}

      <p className="text-sm text-muted">
        {found.length} {found.length === 1 ? "item" : "items"}
        {filtered && (
          <>
            {" "}· <Link prefetch={false} href={browseHref(base, { sort: browse.sort })} className="underline">Clear filters</Link>
          </>
        )}
      </p>

      {found.length === 0 && filtered ? <NoResults base={base} browse={browse} products={products} /> : <ProductGrid products={items} />}

      {pages > 1 && (
        <nav className="flex items-center justify-center gap-4 pt-2 text-sm" aria-label="Pages">
          {page > 1 ? <Link prefetch={false} href={browseHref(base, { ...browse, page: page - 1 })} className={`${chip} border-border`}>← Previous</Link> : <span />}
          <span className="text-muted">Page {page} of {pages}</span>
          {page < pages ? <Link prefetch={false} href={browseHref(base, { ...browse, page: page + 1 })} className={`${chip} border-border`}>Next →</Link> : <span />}
        </nav>
      )}
    </div>
  );
}

/**
 * A search that finds nothing is a buyer telling us exactly what they want. Instead of a dead end: search the
 * whole shop (from a category page), ask us to find it, and a few items that are in stock.
 */
function NoResults({ base, browse, products }: { base: string; browse: Browse; products: Product[] }) {
  const q = browse.q.trim();
  const subject = `Looking for: ${q || "a card"}`;
  const ask = site.supportEmail
    ? `mailto:${site.supportEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`Hi, I'm looking for ${q || "..."}. Condition / budget: `)}`
    : `https://instagram.com/${site.instagram}`;
  const popular = [...products].filter((p) => p.price !== null && p.images.length).slice(0, 4);
  return (
    <div className="space-y-6">
      <div className="rounded-2xl glass p-5 space-y-3">
        <p className="text-lg font-semibold">{q ? <>No &ldquo;{q}&rdquo; in stock right now.</> : "Nothing matches those filters."}</p>
        <p className="text-sm text-muted">
          New cards go up every week, and plenty of stock isn&apos;t listed yet. Tell us what you&apos;re after and we&apos;ll check, or
          look out for one for you.
        </p>
        <div className="flex flex-wrap gap-3">
          <a href={ask} className="rounded-full bg-brand text-brand-ink px-5 py-2 font-medium">
            Ask us to find it
          </a>
          {q && base !== "/shop" && (
            <Link prefetch={false} href={browseHref("/shop", { q })} className="rounded-full border border-border px-5 py-2 font-medium hover:border-brand">
              Search the whole shop
            </Link>
          )}
        </div>
      </div>
      {popular.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-bold">In stock now</h2>
          <ProductGrid products={popular} />
        </section>
      )}
    </div>
  );
}
