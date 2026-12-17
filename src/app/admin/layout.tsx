import { RefreshShop } from "./RefreshShop";
import Link from "next/link";
import type { Metadata } from "next";
import { Suspense } from "react";
import { listOrders } from "@/lib/adminOrders";

export const metadata: Metadata = { robots: { index: false, follow: false } };

const links = [
  { href: "/admin", label: "Dashboard" },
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
      <nav className="flex gap-2 text-sm border-b border-border pb-3 overflow-x-auto">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className="rounded-full border border-border px-4 py-1.5 whitespace-nowrap hover:border-brand">
            {l.label}
            {l.href === "/admin/orders" && (
              <Suspense fallback={null}>
                <OrdersBadge />
              </Suspense>
            )}
          </Link>
        ))}
      </nav>
      {children}
      <RefreshShop />
    </div>
  );
}
