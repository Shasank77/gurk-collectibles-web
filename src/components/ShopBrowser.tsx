import Link from "next/link";
import { ProductGrid } from "@/components/ProductCard";
import { SearchBox } from "@/components/SearchBox";
import { browseHref, didYouMean, filterProducts, gradesOf, LANGS, PAGE_SIZE, priceBands, savingOf, setsOf, showUpTo, SORTS, type Browse } from "@/lib/browse";
import type { Product } from "@/lib/catalogue";
import { CARD_CONDITIONS, conditionGroup } from "@/lib/conditions";
import { site } from "@/lib/site";

// min-h-11 = 44 px, the smallest comfortable tap target on a phone.
const chip = "inline-flex items-center min-h-11 rounded-full border px-3.5 text-sm whitespace-nowrap";

/**
 * Search box, sort, set picker, filter chips, results and "Show more". Works without JavaScript (a plain GET form
 * and links). On phones the chip rows fold into one "Filters" panel so results start higher up the screen.
 */
export function ShopBrowser({ base, products, browse }: { base: string; products: Product[]; browse: Browse }) {
  const found = filterProducts(products, browse);
  const { items, page, pages, left } = showUpTo(found, browse.page);
  const active = [browse.min !== null || browse.max !== null, !!browse.cond, !!browse.lang, !!browse.grade, !!browse.sale].filter(Boolean).length;
  // "Biggest saving" only means something while a sale is on.
  const onSale = products.filter((p) => savingOf(p) > 0).length;
  const sorts = SORTS.filter((x) => x.sort !== "saving" || onSale > 0 || browse.sort === "saving");
  const filtered = !!browse.q || !!browse.set || active > 0;
  const sets = setsOf(products);

  return (
    <div className="space-y-4">
      <form action={base} className="flex flex-wrap gap-2" role="search">
        {/* Phones: the box and its button on one line, sort and set on the next. */}
        <SearchBox defaultValue={browse.q} className="relative flex-1 basis-0 min-w-48" />
        <select name="sort" defaultValue={browse.sort} aria-label="Sort" className="max-sm:order-1 max-sm:grow max-sm:basis-[40%] min-w-0 rounded-full border border-border bg-surface px-3 py-2 text-sm">
          {sorts.map((x) => (
            <option key={x.sort} value={x.sort}>
              {x.label}
            </option>
          ))}
        </select>
        {sets.length > 1 && (
          <select name="set" defaultValue={browse.set ?? ""} aria-label="Set" className="max-sm:order-1 max-sm:grow max-sm:basis-[40%] min-w-0 sm:max-w-[12rem] rounded-full border border-border bg-surface px-3 py-2 text-sm">
            <option value="">All sets</option>
            {sets.map((x) => (
              <option key={x.set} value={x.set}>
                {x.set} ({x.count})
              </option>
            ))}
            {browse.set && !sets.some((x) => x.set === browse.set) && <option value={browse.set}>{browse.set}</option>}
          </select>
        )}
        {browse.min !== null && <input type="hidden" name="min" value={browse.min} />}
        {browse.max !== null && <input type="hidden" name="max" value={browse.max} />}
        {browse.cond && <input type="hidden" name="cond" value={browse.cond.toLowerCase().replace(/\s+/g, "-")} />}
        {browse.lang && <input type="hidden" name="lang" value={LANGS.find((l) => l.lang === browse.lang)!.slug} />}
        {browse.grade && <input type="hidden" name="grade" value={browse.grade.toLowerCase().replace(/\s+/g, "-")} />}
        {browse.sale && <input type="hidden" name="sale" value="1" />}
        <button className="rounded-full bg-brand text-brand-ink px-5 py-2 text-sm font-medium">Search</button>
      </form>

      {/* Phones: one tap-to-open panel. Wider screens: the chip rows as before. */}
      <details className="sm:hidden rounded-2xl border border-border" open={active > 0}>
        <summary className="flex items-center justify-between px-4 py-3 text-sm font-medium cursor-pointer list-none [&::-webkit-details-marker]:hidden">
          <span>
            Filters{active > 0 && <span className="ml-2 rounded-full bg-brand text-brand-ink px-2 py-0.5 text-xs">{active}</span>}
          </span>
          <span aria-hidden="true" className="text-muted">Price, condition, grade, language ▾</span>
        </summary>
        <div className="px-4 pb-4">
          <FilterChips base={base} products={products} browse={browse} wrap />
        </div>
      </details>
      <div className="hidden sm:block">
        <FilterChips base={base} products={products} browse={browse} />
      </div>

      <p className="text-sm text-muted">
        {found.length} {found.length === 1 ? "item" : "items"}
        {browse.set && <> in {browse.set}</>}
        {filtered && (
          <>
            {" "}· <Link prefetch={false} href={browseHref(base, { sort: browse.sort })} className="underline">Clear filters</Link>
          </>
        )}
      </p>

      {found.length === 0 && filtered ? <NoResults base={base} browse={browse} products={products} /> : <ProductGrid products={items} />}

      {page < pages && (
        <div className="flex flex-col items-center gap-2 pt-2">
          <Link
            prefetch={false}
            scroll={false}
            href={browseHref(base, { ...browse, page: page + 1 })}
            className="rounded-full border border-border px-6 py-3 font-medium hover:border-brand"
          >
            Show {Math.min(left, PAGE_SIZE)} more
          </Link>
          <span className="text-xs text-muted">
            Showing {items.length} of {found.length}
          </span>
        </div>
      )}
    </div>
  );
}

/** Language, price band, condition and grade chips (each row only where it means something for these products). */
function FilterChips({ base, products, browse, wrap = false }: { base: string; products: Product[]; browse: Browse; wrap?: boolean }) {
  // Condition chips only where raw cards are listed (not on sealed or coins pages).
  const hasRaw = products.some((p) => conditionGroup(p.condition));
  // English / Japanese chips only where both are listed (the whole shop, not the Japanese or coins pages).
  const bothLangs = products.some((p) => p.language === "Japanese") && products.some((p) => p.language === "English" && !/coin|banknote/i.test(p.type));
  // Grade chips (PSA 10, CGC 9.5 ...) where slabs are listed.
  const grades = gradesOf(products);
  const onSale = products.filter((p) => savingOf(p) > 0).length;
  const row = wrap ? "flex flex-wrap gap-2" : "-mx-4 px-4 flex gap-2 overflow-x-auto [scrollbar-width:none]";
  const link = (on: boolean, href: string, label: string, extra = "") => (
    <Link prefetch={false} key={label} href={href} className={`${chip} ${extra} ${on ? "border-brand text-brand" : "border-border hover:border-brand"}`} aria-current={on || undefined}>
      {label}
    </Link>
  );
  return (
    <div className="space-y-3">
      {onSale > 0 && (
        <div className={row} aria-label="On sale">
          {link(
            !!browse.sale,
            browseHref(base, { ...browse, sale: !browse.sale, sort: browse.sale ? browse.sort : "saving", page: 1 }),
            `🏷️ On sale (${onSale})`,
            "font-medium",
          )}
        </div>
      )}
      {bothLangs && (
        <div className={row} aria-label="Card language">
          {LANGS.map(({ lang, label }) => {
            const on = browse.lang === lang;
            return link(on, browseHref(base, { ...browse, lang: on ? null : lang, page: 1 }), `${label} Pokémon`, "font-medium");
          })}
        </div>
      )}
      <div className={row} aria-label="Price">
        {priceBands.map((band) => {
          const on = browse.min === band.min && browse.max === band.max;
          return link(on, browseHref(base, { ...browse, min: on ? null : band.min, max: on ? null : band.max, page: 1 }), band.label);
        })}
      </div>
      {hasRaw && (
        <div className={row} aria-label="Card condition">
          {CARD_CONDITIONS.map((c) => {
            const on = browse.cond === c;
            return link(on, browseHref(base, { ...browse, cond: on ? null : c, page: 1 }), c);
          })}
        </div>
      )}
      {grades.length > 0 && (
        <div className={row} aria-label="Grade">
          {grades.map(({ grade, count }) => {
            const on = browse.grade === grade;
            return link(on, browseHref(base, { ...browse, grade: on ? null : grade, page: 1 }), `${grade} (${count})`);
          })}
        </div>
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
  const suggestion = q ? didYouMean(products, q) : null;
  return (
    <div className="space-y-6">
      <div className="rounded-2xl glass p-5 space-y-3">
        <p className="text-lg font-semibold">{q ? <>No &ldquo;{q}&rdquo; in stock right now.</> : "Nothing matches those filters."}</p>
        {suggestion && (
          <p className="text-base">
            Did you mean{" "}
            <Link prefetch={false} href={browseHref(base, { q: suggestion })} className="font-semibold text-brand underline">
              {suggestion}
            </Link>
            ?
          </p>
        )}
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
