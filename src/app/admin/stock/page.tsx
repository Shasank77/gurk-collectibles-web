import type { Metadata } from "next";
import Link from "next/link";
import { dropPrice } from "./actions";
import { agedStock, belowCost, dropTenPercent, needsFixing, type Issue } from "@/lib/inventory/health";
import { loadInventory } from "@/lib/inventory/source";
import { formatAUD } from "@/lib/money";
import { sydneyDay } from "@/lib/sales";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Stock to fix" };

type Props = { searchParams: Promise<{ msg?: string; all?: string }> };

const btn = "rounded-full border border-border px-3 py-1 text-sm hover:border-brand whitespace-nowrap";
const ISSUES: Issue[] = ["no image at all", "no list price", "no cost", "no photo"];
const SHOWN = 40;

export default async function StockToFix({ searchParams }: Props) {
  const { msg, all } = await searchParams;
  const inv = await loadInventory();
  const fix = needsFixing(inv.rows);
  const { aged, noDate } = agedStock(inv.rows, sydneyDay());
  const buckets = ([90, 60, 30] as const).map((b) => ({ b, n: aged.filter((a) => a.bucket === b).length }));
  const fixRows = all ? fix.rows : fix.rows.slice(0, SHOWN);

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="text-3xl font-bold">Stock to fix</h1>
        <p className="text-sm text-muted">Unsold items missing something, and items that have been listed a long time. Your PC items are left out.</p>
      </div>
      {msg && <p className="rounded-lg border border-border bg-surface p-3 text-sm">{msg}</p>}
      {inv.source === "sample" && <p className="text-sm text-brand">Sample data: changes need the Sheet connected.</p>}

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Needs fixing ({fix.rows.length})</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {ISSUES.map((i) => (
            <div key={i} className="rounded-xl border border-border bg-surface p-3">
              <p className="text-sm text-muted first-letter:uppercase">{i}</p>
              <p className="text-2xl font-semibold tabular-nums">{fix.counts[i]}</p>
            </div>
          ))}
        </div>
        <p className="text-sm text-muted">
          No image at all shows a card back on the website. Profit stays wrong until costs are filled in
          {fix.soldNoCost ? `: ${fix.soldNoCost} sold items have no cost either` : ""}. Fix them in Items or the Sheet.
        </p>
        <ul className="divide-y divide-border rounded-xl border border-border bg-surface text-sm">
          {fixRows.map(({ row, issues }) => (
            <li key={row.sku} className="flex flex-wrap items-center gap-x-3 gap-y-1 p-3">
              <Link prefetch={false} href={`/admin/items?q=${encodeURIComponent(row.sku)}`} className="font-mono text-xs underline">
                {row.sku}
              </Link>
              <span className="flex-1 min-w-48">{row.item}</span>
              <span className="flex flex-wrap gap-1">
                {issues.map((i) => (
                  <span key={i} className={`rounded-full px-2 py-0.5 text-xs ${i === "no image at all" || i === "no list price" ? "bg-amber-400/15 text-amber-300" : "border border-border text-muted"}`}>
                    {i}
                  </span>
                ))}
              </span>
            </li>
          ))}
        </ul>
        {!all && fix.rows.length > SHOWN && (
          <Link prefetch={false} href="/admin/stock?all=1" className={`${btn} inline-block`}>
            Show all {fix.rows.length}
          </Link>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Aged stock ({aged.length})</h2>
        <div className="grid grid-cols-3 gap-3">
          {buckets.map(({ b, n }) => (
            <div key={b} className={`rounded-xl border p-3 ${b === 90 && n ? "border-amber-400 bg-amber-400/10" : "border-border bg-surface"}`}>
              <p className="text-sm text-muted">{b === 90 ? "90+ days" : b === 60 ? "60 to 89 days" : "30 to 59 days"}</p>
              <p className="text-2xl font-semibold tabular-nums">{n}</p>
            </div>
          ))}
        </div>
        <p className="text-sm text-muted">
          Days since the Sheet&apos;s Listed date{noDate ? ` (${noDate} items have no Listed date, so they aren't counted)` : ""}. &ldquo;Drop 10%&rdquo; changes the
          list price in the Sheet only when you press it, for every unsold unit at the same price. The Monday reprice can change it again, and eBay keeps its own price.
        </p>
        <ul className="divide-y divide-border rounded-xl border border-border bg-surface text-sm">
          {aged.map(({ row, days }) => {
            const next = row.listPrice !== null ? dropTenPercent(row.listPrice) : null;
            return (
              <li key={row.sku} className="flex flex-wrap items-center gap-x-3 gap-y-1 p-3">
                <span className="tabular-nums w-14 text-muted">{days} d</span>
                <span className="font-mono text-xs">{row.sku}</span>
                <span className="flex-1 min-w-48">{row.item}</span>
                <span className="tabular-nums">{row.listPrice !== null ? formatAUD(row.listPrice) : <span className="text-muted">no price</span>}</span>
                {next !== null && (
                  <form action={dropPrice} className="flex items-center gap-2">
                    <input type="hidden" name="sku" value={row.sku} />
                    <input type="hidden" name="was" value={row.listPrice!} />
                    {belowCost(next, row.cost) && <span className="text-xs text-amber-300">below cost + fees</span>}
                    <button className={btn}>Drop 10% to {formatAUD(next)}</button>
                  </form>
                )}
              </li>
            );
          })}
          {!aged.length && <li className="p-3 text-muted">Nothing listed 30 days or more.</li>}
        </ul>
      </section>
    </div>
  );
}
