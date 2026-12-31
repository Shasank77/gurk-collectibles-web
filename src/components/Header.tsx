import { freeShippingOver } from "@/lib/checkout";
import { announcement } from "@/lib/delivery";
import Link from "next/link";
import { site } from "@/lib/site";
import { CartLink } from "@/components/cart";
import { SearchBox } from "@/components/SearchBox";

const nav = [
  { href: "/shop", label: "Shop" },
  { href: "/gifts", label: "Gift guide" },
  { href: "/we-buy", label: "Sell your cards" },
  { href: "/about", label: "About" },
  { href: "/shipping", label: "Shipping" },
  { href: "/contact", label: "Contact" },
];

export function Header() {
  const note = announcement(new Date());
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/70 backdrop-blur-xl">
      {!site.checkoutOpen ? (
        <div className="border-b border-border bg-surface-solid text-center text-xs font-medium text-muted py-1.5 px-4">
          {site.live ? "Checkout opens soon. Buy any item now through our " : "Preview: this site isn't open yet. Shop with us on "}
          <a className="underline" href={site.ebayUrl}>eBay store</a>.
        </div>
      ) : (
        <div className="border-b border-border bg-surface-solid text-center text-xs font-medium text-muted py-1.5 px-4">
          Free shipping over ${freeShippingOver()}
          {note && ` · ${note}`}
        </div>
      )}
      <div className="max-w-6xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-3">
        <Link prefetch={false} href="/" className="text-xl font-bold tracking-tight">
          Gurk <span className="holo-text">Collectibles</span>
        </Link>
        {site.checkoutOpen && <span className="sm:hidden ml-auto mr-2"><CartLink /></span>}
        {/* Search on every page: its own line on phones, between the logo and the menu on wider screens. */}
        <form action="/shop" role="search" className="w-full sm:w-auto sm:flex-1 sm:max-w-sm flex gap-2">
          <SearchBox id="header-q" defaultValue="" className="relative flex-1 min-w-0" />
          <button className="rounded-full border border-border px-4 py-2 text-sm font-medium hover:border-brand">Search</button>
        </form>
        <nav className="-mx-4 px-4 sm:mx-0 sm:px-0 w-[calc(100%+2rem)] sm:w-auto flex gap-x-5 text-sm overflow-x-auto whitespace-nowrap [scrollbar-width:none]">
          {nav.map((n) => (
            <Link prefetch={false} key={n.href} href={n.href} className="py-1 text-muted hover:text-foreground transition-colors">
              {n.label}
            </Link>
          ))}
          <Link prefetch={false} href="/account" className="hidden sm:inline py-1 text-muted hover:text-foreground transition-colors">
            Account
          </Link>
          {site.checkoutOpen && <span className="hidden sm:inline"><CartLink /></span>}
        </nav>
      </div>
    </header>
  );
}
