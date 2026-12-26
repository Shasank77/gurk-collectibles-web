import Link from "next/link";
import { ProductImage } from "@/components/ProductCard";
import { categoryOf, slugOf } from "@/lib/catalogue";
import type { FeaturedDeal as Deal } from "@/lib/featured";
import { formatAUD } from "@/lib/money";

/** Promoted item with live "only N left" stock from the Sheet. */
export function FeaturedDeal({ deal, compact = false }: { deal: Deal; compact?: boolean }) {
  const { product: p, left } = deal;
  const href = `/product/${slugOf(p)}`;
  // On the shop page it's a slim strip on phones, so the products stay near the top.
  const slim = compact ? "max-sm:p-3 max-sm:gap-3 max-sm:grid-cols-[auto_1fr] max-sm:rounded-2xl" : "";
  return (
    <section aria-label="Featured deal" className={`relative overflow-hidden rounded-3xl glass p-5 sm:p-7 grid gap-5 sm:grid-cols-[auto_1fr] items-center ${slim}`}>
      <div aria-hidden className="pointer-events-none absolute -top-24 right-0 h-64 w-64 rounded-full bg-amber-400/20 blur-3xl" />
      <Link prefetch={false} href={href} className={`relative mx-auto ${compact ? "w-16 sm:w-28" : "w-36 sm:w-44"}`}>
        <ProductImage product={p} />
      </Link>
      <div className={`relative ${compact ? "space-y-1.5 sm:space-y-3" : "space-y-3"}`}>
        <p className="inline-flex items-center gap-2 rounded-full bg-amber-400/15 text-amber-300 px-3 py-1 text-xs font-semibold uppercase tracking-wide">
          {featuredLabel(p.wasPrice !== undefined)} · {left === 1 ? "last one" : `only ${left} left`}
        </p>
        <h2 className={`${compact ? "text-base sm:text-xl" : "text-2xl sm:text-3xl"} font-bold tracking-tight`}>{p.name}</h2>
        <p className={`text-muted ${compact ? "max-sm:hidden" : ""}`}>
          {[categoryOf(p) === "sealed" ? "Factory sealed" : p.condition, p.set].filter(Boolean).join(", ")}. Sent tracked
          {p.price! >= 100 ? " and insured" : ""} from Grafton NSW.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <span className={`${compact ? "text-xl sm:text-3xl" : "text-3xl"} font-semibold`}>
            {formatAUD(p.price!)}
            {p.wasPrice !== undefined && <s className="ml-2 text-lg font-normal text-muted">{formatAUD(p.wasPrice)}</s>}
          </span>
          <Link prefetch={false} href={href} className={`rounded-full bg-brand text-brand-ink ${compact ? "px-4 py-2 sm:px-6 sm:py-3" : "px-6 py-3"} font-medium shadow-lg shadow-fuchsia-500/20`}>
            Buy now
          </Link>
        </div>
      </div>
    </section>
  );
}

/**
 * "Deal" only when a sale has actually cut the price (the was-price shows beside it); otherwise "Spotlight".
 * Calling a full-price item a deal can mislead buyers under Australian consumer law.
 */
export function featuredLabel(onSale: boolean): string {
  return onSale ? "Sale" : "Spotlight";
}
