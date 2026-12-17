import Link from "next/link";
import { site } from "@/lib/site";
import { categories } from "@/lib/catalogue";
import { policyLinks } from "@/components/PolicyPage";
import { SavedLink } from "@/components/Saved";
import { AbnLink } from "@/components/AbnLink";

const heading = "font-semibold text-foreground mb-2";
const link = "hover:text-brand";

/** Grouped footer: Shop, Help, Follow us, then the business details in one line at the bottom. */
export function Footer() {
  return (
    <footer className="border-t border-border bg-surface-solid/60 mt-16 text-sm text-muted">
      <div className="max-w-6xl mx-auto px-4 py-10 grid gap-8 grid-cols-2 sm:grid-cols-4">
        <div className="col-span-2 sm:col-span-1 space-y-2">
          <p className="text-base font-bold text-foreground">
            Gurk <span className="holo-text">Collectibles</span>
          </p>
          <p>{site.tagline}</p>
          <p>
            ★ {site.ebayFeedback} · {site.ebayOrders} eBay orders
          </p>
        </div>
        <nav aria-label="Shop">
          <p className={heading}>Shop</p>
          <ul className="space-y-1.5">
            {categories.map((c) => (
              <li key={c.slug}>
                <Link prefetch={false} href={`/shop/${c.slug}`} className={link}>{c.name}</Link>
              </li>
            ))}
            <li><Link prefetch={false} href="/gifts" className={link}>Gift guide</Link></li>
          </ul>
        </nav>
        <nav aria-label="Help">
          <p className={heading}>Help</p>
          <ul className="space-y-1.5">
            <li><Link prefetch={false} href="/contact" className={link}>Contact us</Link></li>
            <li><Link prefetch={false} href="/account" className={link}>My orders</Link></li>
            <li><SavedLink className={link} /></li>
            {policyLinks.map((l) => (
              <li key={l.href}><Link prefetch={false} href={l.href} className={link}>{l.label}</Link></li>
            ))}
            <li><Link prefetch={false} href="/guides" className={link}>Collector guides</Link></li>
            <li><Link prefetch={false} href="/we-buy" className={link}>Sell your cards</Link></li>
          </ul>
        </nav>
        <div>
          <p className={heading}>Follow us</p>
          <ul className="space-y-1.5">
            <li><a href={`https://instagram.com/${site.instagram}`} className={link}>Instagram @{site.instagram}</a></li>
            <li><a href={site.ebayUrl} className={link}>Our eBay store</a></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border">
        <p className="max-w-6xl mx-auto px-4 py-4 text-xs">
          © {new Date().getFullYear()} {site.name} · {site.location}, Australia
          {site.abn && (
            <>
              {" · "}
              <AbnLink abn={site.abn} />
            </>
          )}{" "}
          · Prices in AUD incl. GST ·
          Shipped with Australia Post
        </p>
      </div>
    </footer>
  );
}
