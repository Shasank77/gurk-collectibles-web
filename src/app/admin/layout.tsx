import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { robots: { index: false, follow: false } };

const links = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/add", label: "Add listing" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/items", label: "Items" },
  { href: "/admin/sales", label: "Sales" },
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
    </div>
  );
}
