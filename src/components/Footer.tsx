import Link from "next/link";
import { site } from "@/lib/site";
import { policyLinks } from "@/components/PolicyPage";
import { SavedLink } from "@/components/Saved";

export function Footer() {
  return (
    <footer className="border-t border-border bg-surface-solid/60 mt-16 text-sm text-muted">
      <div className="max-w-6xl mx-auto px-4 py-8 grid gap-6 sm:grid-cols-3">
        <div>
          <p className="font-semibold text-foreground">{site.name}</p>
          <p>{site.location}, Australia</p>
          {site.abn && <p>ABN {site.abn}</p>}
        </div>
        <div className="space-y-1">
          <p>All prices in AUD and include GST.</p>
          <p>Ships Australia-wide with Australia Post.</p>
          <p>
            {site.checkoutOpen ? "Buy here with secure checkout, or through our eBay store." : "Buy online through our eBay store."} Local
            pickup in Grafton by arrangement.
          </p>
        </div>
        <div className="space-y-1">
          <p><SavedLink className="hover:text-brand" /></p>
          <p><a href={site.ebayUrl} className="hover:text-brand">Our eBay store</a></p>
          <p><a href={`https://instagram.com/${site.instagram}`} className="hover:text-brand">Instagram @{site.instagram}</a></p>
          {policyLinks.map((l) => (
            <p key={l.href}><Link prefetch={false} href={l.href} className="hover:text-brand">{l.label}</Link></p>
          ))}
        </div>
      </div>
    </footer>
  );
}
