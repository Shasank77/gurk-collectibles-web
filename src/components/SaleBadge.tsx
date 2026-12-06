import Link from "next/link";
import type { Product } from "@/lib/catalogue";
import { SALE_CATEGORIES, saleState, sydneyDay, type Sale } from "@/lib/sales";

/** "24 Dec" from yyyy-mm-dd. */
export function shortDay(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  return d.toLocaleDateString("en-AU", { day: "numeric", month: "short", timeZone: "UTC" });
}

export function SaleBadge({ percent }: { percent: number }) {
  return (
    <span className="absolute top-2 left-2 rounded-full bg-brand text-brand-ink text-xs font-semibold px-2 py-0.5">
      −{percent}%
    </span>
  );
}

export function SaleLine({ sale }: { sale: NonNullable<Product["sale"]> }) {
  return (
    <p className="text-sm font-medium text-brand">
      {sale.name}: {sale.percent}% off{sale.ends ? `, ends ${shortDay(sale.ends)}` : ""}.
    </p>
  );
}

function coverage(s: Sale): string {
  if (s.all) return "everything";
  const names = s.categories.map((slug) => SALE_CATEGORIES.find((c) => c.slug === slug)?.name.toLowerCase() ?? slug);
  if (s.skus.length) names.push("selected items");
  return names.join(", ").replace(/, ([^,]*)$/, " and $1");
}

/** A strip naming the sales running today (home and shop pages). Nothing when none are running. */
export function SaleBanner({ sales }: { sales: Sale[] }) {
  const today = sydneyDay();
  const running = sales.filter((s) => saleState(s, today) === "running");
  if (!running.length) return null;
  return (
    <div className="rounded-2xl border border-brand bg-brand/10 px-4 py-3 text-sm space-y-1">
      {running.map((s, i) => (
        <p key={i}>
          <strong>{s.name}:</strong> {s.percent}% off {coverage(s)}
          {s.ends ? `, until ${shortDay(s.ends)}` : ""}.{" "}
          <Link prefetch={false} href={!s.all && s.categories.length === 1 && !s.skus.length ? `/shop/${s.categories[0]}` : "/shop"} className="text-brand underline">
            Shop now
          </Link>
        </p>
      ))}
    </div>
  );
}
