import Link from "next/link";
import { site } from "@/lib/site";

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
      {!site.live && (
        <div className="bg-accent text-black text-center text-xs font-medium py-1">
          Preview: this site isn&apos;t open yet. Shop with us on{" "}
          <a className="underline" href={site.ebayUrl}>eBay</a>.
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
        </nav>
      </div>
    </header>
  );
}
