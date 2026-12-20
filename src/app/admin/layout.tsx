import { RefreshShop } from "./RefreshShop";
import Link from "next/link";
import type { Metadata } from "next";
import { Suspense } from "react";
import { listOrders } from "@/lib/adminOrders";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  // "Add to Home Screen" opens straight into the admin, full screen.
  manifest: "/admin-manifest.webmanifest",
  appleWebApp: { capable: true, title: "Gurk admin", statusBarStyle: "black-translucent" },
  icons: { apple: "/admin-icon.png" },
};

const links = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/visitors", label: "Visitors" },
  { href: "/admin/insights", label: "Insights" },
  { href: "/admin/add", label: "Add listing" },
  { href: "/admin/bulk", label: "Bulk edit" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/reprice", label: "Monday prices" },
  { href: "/admin/items", label: "Items" },
  { href: "/admin/stock", label: "Stock to fix" },
  { href: "/admin/sales", label: "Sales" },
  { href: "/admin/gst", label: "GST" },
];

/** Orders waiting to post (paid, not shipped, no cancel request or refund). Streams in so it never slows the page. */
async function OrdersBadge() {
  const orders = await listOrders().catch(() => null);
  const n = orders?.filter((o) => !o.shipped && !o.cancelRequested && o.refunded === 0).length ?? 0;
  return n ? <span className="ml-1.5 rounded-full bg-brand text-brand-ink px-1.5 text-xs font-semibold tabular-nums">{n}</span> : null;
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-6">
      <nav className="sticky top-0 z-20 -mx-4 px-4 py-2 flex gap-2 text-sm border-b border-border bg-background/95 backdrop-blur overflow-x-auto sm:static sm:mx-0 sm:px-0 sm:py-0 sm:pb-3 sm:bg-transparent sm:backdrop-blur-none">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className="rounded-full border border-border px-4 py-2 sm:py-1.5 whitespace-nowrap hover:border-brand">
            {l.label}
            {l.href === "/admin/orders" && (
              <Suspense fallback={null}>
                <OrdersBadge />
              </Suspense>
            )}
          </Link>
        ))}
      </nav>
      <form action="/admin/items" className="flex gap-2 max-w-sm" role="search">
        <input type="hidden" name="show" value="all" />
        <input
          name="q"
          placeholder="Jump to SKU or name"
          aria-label="Jump to SKU or name"
          className="flex-1 rounded-lg border border-border bg-surface px-3 py-1.5 text-base"
        />
        <button className="rounded-full border border-border px-4 py-1.5 text-sm hover:border-brand">Go</button>
      </form>
      {children}
      <RefreshShop />
    </div>
  );
}
