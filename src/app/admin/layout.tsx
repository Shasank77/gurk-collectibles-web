import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { robots: { index: false, follow: false } };

const links = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/add", label: "Add listing" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/items", label: "Items" },
  { href: "/admin/stock", label: "Stock to fix" },
  { href: "/admin/sales", label: "Sales" },
  { href: "/admin/gst", label: "GST" },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-6">
      <nav className="flex gap-2 text-sm border-b border-border pb-3 overflow-x-auto">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className="rounded-full border border-border px-4 py-1.5 whitespace-nowrap hover:border-brand">
            {l.label}
          </Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
