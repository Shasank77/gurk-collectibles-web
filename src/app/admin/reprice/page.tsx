import type { Metadata } from "next";
import Link from "next/link";
import { lookupRates } from "@/lib/cardLookup";
import { loadInventory } from "@/lib/inventory/source";
import { repricePreview } from "@/lib/inventory/repricePreview";
import { formatAUD } from "@/lib/money";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Monday prices" };

type Props = { searchParams: Promise<{ show?: string }> };

const btn = "rounded-full border border-border px-4 py-1.5 text-sm hover:border-brand";

/**
 * Read-only look at what the pricing rule would make each item's price, so the Monday reprice holds no surprises. This
 * page changes nothing, and the Monday job itself is not touched.
 */
export default async function RepricePreview({ searchParams }: Props) {
  const { show = "all" } = await searchParams;
  const inv = await loadInventory();
  const { markup } = lookupRates();
  const all = repricePreview(inv.rows, markup);
  const up = all.filter((l) => l.change > 0);
  const down = all.filter((l) => l.change < 0);
  const list = show === "up" ? up : show === "down" ? down : all;
  const warn = all.filter((l) => l.belowCost).length;

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <h1 className="text-3xl font-bold">Monday prices</h1>
        <p className="text-sm text-muted mt-1">
          What each unsold item&apos;s price would be under the pricing rule: market value + {Math.round(markup * 100)}
          %, rounded up to .99. This page only looks, it changes nothing. The Monday reprice may also update market
          values first, so its final prices can differ.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-3 text-center">
        <div className="rounded-xl border border-border p-3">
          <p className="text-2xl font-bold tabular-nums">{up.length}</p>
          {inv.updatedAt && (
            <p className="text-xs text-muted">
              Sheet read {new Date(inv.updatedAt).toLocaleString("en-AU", { timeZone: "Australia/Sydney" })}.
            </p>
          )}
        </div>
        <div className="rounded-xl border border-border p-3">
          <p className="text-2xl font-bold tabular-nums">{down.length}</p>
          <p className="text-xs text-muted">would go down</p>
        </div>
        <div className={`rounded-xl border p-3 ${warn ? "border-amber-400" : "border-border"}`}>
          <p className="text-2xl font-bold tabular-nums">{warn}</p>
          <p className="text-xs text-muted">below cost + eBay fee</p>
        </div>
      </div>

      <nav className="flex flex-wrap gap-2 text-sm">
        {[
          ["all", `All (${all.length})`],
          ["up", `Up (${up.length})`],
          ["down", `Down (${down.length})`],
        ].map(([k, label]) => (
          <Link
            key={k}
            prefetch={false}
            href={`/admin/reprice?show=${k}`}
            className={`${btn} ${show === k ? "border-brand" : ""}`}
          >
            {label}
          </Link>
        ))}
      </nav>

      {!list.length ? (
        <p className="text-sm text-muted">Every price already matches the rule (within $1). Nothing would change.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-muted">
              <tr>
                <th className="py-2 pr-3">Item</th>
                <th className="py-2 pr-3 text-right">Market</th>
                <th className="py-2 pr-3 text-right">Now</th>
                <th className="py-2 pr-3 text-right">Rule</th>
                <th className="py-2 text-right">Change</th>
              </tr>
            </thead>
            <tbody>
              {list.map((l) => (
                <tr key={`${l.sku}|${l.condition}|${l.listPrice}`} className="border-t border-border align-top">
                  <td className="py-2 pr-3">
                    <p>
                      <span className="font-mono text-xs text-muted">{l.sku}</span> {l.item}
                    </p>
                    <p className="text-xs text-muted">
                      {[
                        l.condition,
                        l.units > 1 ? `${l.units} units` : "",
                        l.compsChecked ? `comps ${l.compsChecked}` : "",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                      {l.belowCost && <span className="ml-1 text-amber-600">· below cost + eBay fee</span>}
                    </p>
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums">{formatAUD(l.marketValue)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{formatAUD(l.listPrice)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums font-medium">{formatAUD(l.target)}</td>
                  <td className={`py-2 text-right tabular-nums ${l.change > 0 ? "text-green-600" : "text-red-600"}`}>
                    {l.change > 0 ? "+" : "−"}
                    {formatAUD(Math.abs(l.change))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-muted">
        Sheet read {new Date(inv.updatedAt).toLocaleString("en-AU", { timeZone: "Australia/Sydney" })}.
      </p>
    </div>
  );
}
