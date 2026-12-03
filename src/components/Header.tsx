import Link from "next/link";
import { site } from "@/lib/site";
import { CartLink } from "@/components/cart";

const nav = [
  { href: "/shop", label: "Shop" },
  { href: "/we-buy", label: "We buy collections" },
  { href: "/about", label: "About" },
  { href: "/shipping-returns", label: "Shipping" },
  { href: "/contact", label: "Contact" },
];

export function Header() {
  return (
    <header className="border-b border-border bg-surface">
      {!site.checkoutOpen ? (
        <div className="bg-accent text-black text-center text-xs font-medium py-1 px-4">
          {site.live ? "Checkout opens soon. Buy any item now through our " : "Preview: this site isn't open yet. Shop with us on "}
          <a className="underline" href={site.ebayUrl}>eBay store</a>.
        </div>
      ) : (
        <div className="bg-accent text-black text-center text-xs font-medium py-1 px-4">
          Christmas: order by 18 December for delivery before Christmas (Australia Post).
        </div>
      )}
      <div className="max-w-6xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-3">
        <Link href="/" className="text-xl font-bold tracking-tight">
          Gurk <span className="text-brand">Collectibles</span>
        </Link>
        <nav className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className="hover:text-brand">
              {n.label}
            </Link>
          ))}
          {site.checkoutOpen && <CartLink />}
        </nav>
      </div>
    </header>
  );
}
