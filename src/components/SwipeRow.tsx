import Link from "next/link";
import { ProductCard, ProductImage } from "@/components/ProductCard";
import { formatAUD } from "@/lib/money";
import { slugOf, type Product } from "@/lib/catalogue";
import { ScrollArrows } from "@/components/ScrollArrows";

/** Horizontal scroll that snaps card by card. Swiped by the visitor, never auto-rotating. */
// "relative" keeps absolutely positioned bits inside cards (screen-reader text, badges) clipped by the row,
// otherwise they stretch the whole page sideways on phones.
const scroller = "relative flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";
/** Bleeds to the screen edge on phones (the page has a 16px gutter). */
const row = `${scroller} -mx-4 px-4 scroll-px-4`;

/** Product cards: a swipe row on phones, a normal grid from tablet width up. */
export function SwipeGrid({ products }: { products: Product[] }) {
  return (
    <div className={`${row} sm:mx-0 sm:px-0 sm:grid sm:grid-cols-3 lg:grid-cols-4 sm:gap-5 sm:overflow-visible`}>
      {products.map((p, i) => (
        <div key={p.sku} className="snap-start shrink-0 w-[46%] sm:w-auto grid">
          <ProductCard product={p} eager={i < 2} />
        </div>
      ))}
    </div>
  );
}

/** Big, glowing cards for the best items: the "slider", swiped on every screen size. */
export function Spotlight({ products }: { products: Product[] }) {
  return (
    <ScrollArrows label="Top picks" className={`${scroller} -mx-5 px-5 scroll-px-5 py-3 sm:mx-0 sm:px-0`}>
      {products.map((p, i) => (
        <Link prefetch={false} key={p.sku} href={`/product/${slugOf(p)}`} className="group relative snap-start shrink-0 w-[58%] sm:w-56">
          <div
            aria-hidden
            className="hidden sm:block absolute inset-x-6 top-8 bottom-12 -z-10 rounded-3xl blur-2xl opacity-60 group-hover:opacity-90 transition-opacity"
            style={{ backgroundImage: "var(--holo)" }}
          />
          <div className="rounded-2xl glass p-3">
            {/* Staggered so the cards don't all shine at once. */}
            <div className="foil rounded-lg" style={{ "--foil-delay": `${i * 0.8}s` } as React.CSSProperties}>
              <ProductImage product={p} large eager={i < 2} />
            </div>
            <p className="mt-2 text-sm font-medium leading-snug break-words">{p.name}</p>
            {p.price !== null && (
              <span className="mt-1 inline-block rounded-full bg-accent/15 text-accent px-2.5 py-0.5 text-sm font-semibold">{formatAUD(p.price)}</span>
            )}
          </div>
        </Link>
      ))}
    </ScrollArrows>
  );
}

/** Chips or tiles in one swipeable line on phones, wrapping on wider screens. */
export function ChipRow({ children, label }: { children: React.ReactNode; label?: string }) {
  // A row with no links in it needs a label: that makes it a tab stop, so the keyboard can scroll it.
  return <div {...(label ? { role: "region", tabIndex: 0, "aria-label": label } : {})} className={`${row} sm:mx-0 sm:px-0 sm:flex-wrap sm:overflow-visible`}>{children}</div>;
}
