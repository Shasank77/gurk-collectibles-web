import type { Metadata } from "next";
import Link from "next/link";
import { bulkEdit } from "./actions";
import { MAX_BULK_WRITES } from "@/lib/inventory/bulk";
import { isKept, isRemoved, isSold } from "@/lib/inventory/metrics";
import type { InventoryRow } from "@/lib/inventory/parse";
import { loadInventory } from "@/lib/inventory/source";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Bulk edit" };

type Props = { searchParams: Promise<{ q?: string; show?: string; msg?: string }> };

const SHOW: [string, string, (r: InventoryRow) => boolean][] = [
  ["open", "Not sold", () => true],
  ["instock", "In stock", (r) => r.status.toLowerCase() === "in stock"],
  ["listed", "Listed", (r) => r.status.toLowerCase() === "listed"],
  ["nocost", "No cost", (r) => r.cost === null],
  ["nomarket", "No market value", (r) => r.marketValue === null],
];

const box = "rounded-lg border border-border bg-background px-2 py-1.5 text-base w-24 tabular-nums";
const btn = "rounded-full border border-border px-4 py-2 text-sm hover:border-brand";
const money = (n: number | null) => (n === null ? "" : String(n));

export default async function Bulk({ searchParams }: Props) {
  const { q = "", show = "open", msg } = await searchParams;
  const inv = await loadInventory();
  const test = SHOW.find(([id]) => id === show)?.[2] ?? SHOW[0][2];
  const needle = q.trim().toLowerCase();
  const all = inv.rows
    .filter((r) => !isSold(r) && !isRemoved(r) && !isKept(r))
    .filter(test)
    .filter((r) => !needle || `${r.sku} ${r.item} ${r.type}`.toLowerCase().includes(needle))
    .sort((a, b) => (b.listPrice ?? b.marketValue ?? 0) - (a.listPrice ?? a.marketValue ?? 0));
  const rows = all.slice(0, 60);
  const back = `/admin/bulk?q=${encodeURIComponent(q)}&show=${show}`;

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold">Bulk edit</h1>
      <p className="text-sm text-muted">
        Change cost, market value or list price in the boxes and press Save changes: only the boxes you changed are written.
        Or tick items and use a button underneath. Nothing changes until you press a button. Up to {MAX_BULK_WRITES} rows a press.
      </p>
      {msg && <p className="rounded-lg border border-border bg-surface p-3 text-sm">{msg}</p>}
      {inv.source === "sample" && <p className="text-sm text-brand">Sample data: changes need the Sheet connected.</p>}

      <div className="flex flex-wrap gap-2 text-sm">
        {SHOW.map(([id, label]) => (
          <Link
            key={id}
            href={`/admin/bulk?show=${id}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
            className={`rounded-full border px-3 py-1.5 ${id === show ? "border-brand text-brand" : "border-border"}`}
          >
            {label}
          </Link>
        ))}
      </div>
      <form action="/admin/bulk" className="flex gap-2 max-w-md">
        <input type="hidden" name="show" value={show} />
        <input name="q" defaultValue={q} placeholder="Search SKU or name" className="flex-1 rounded-lg border border-border bg-surface px-3 py-2 text-base" />
        <button className={btn}>Search</button>
      </form>
      <p className="text-xs text-muted">
        Showing {rows.length} of {all.length}, highest value first. A list price change also moves the other unsold units of the
        same item at the same price, so the website keeps them as one listing.
      </p>

      <form action={bulkEdit} className="space-y-4">
        <input type="hidden" name="back" value={back} />
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead className="bg-surface text-left text-muted">
              <tr>
                <th className="p-2">Tick</th>
                <th className="p-2">Item</th>
                <th className="p-2">Cost</th>
                <th className="p-2">Market</th>
                <th className="p-2">List</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.sku} className="border-t border-border align-top">
                  <td className="p-2">
                    <input type="checkbox" name="pick" value={r.sku} aria-label={`Tick ${r.sku}`} className="size-5" />
                    <input type="hidden" name="row" value={r.sku} />
                    <input type="hidden" name={`was-cost:${r.sku}`} value={money(r.cost)} />
                    <input type="hidden" name={`was-market:${r.sku}`} value={money(r.marketValue)} />
                    <input type="hidden" name={`was-list:${r.sku}`} value={money(r.listPrice)} />
                  </td>
                  <td className="p-2 min-w-48">
                    <span className="block font-medium">{r.item}</span>
                    <span className="block text-xs text-muted">
                      {r.sku} · {r.status} · {r.condition}
                    </span>
                  </td>
                  <td className="p-2">
                    <input name={`cost:${r.sku}`} defaultValue={money(r.cost)} inputMode="decimal" aria-label={`Cost of ${r.sku}`} className={box} />
                  </td>
                  <td className="p-2">
                    <input name={`market:${r.sku}`} defaultValue={money(r.marketValue)} inputMode="decimal" aria-label={`Market value of ${r.sku}`} className={box} />
                  </td>
                  <td className="p-2">
                    <input name={`list:${r.sku}`} defaultValue={money(r.listPrice)} inputMode="decimal" aria-label={`List price of ${r.sku}`} className={box} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button name="op" value="save" className="rounded-full bg-brand text-brand-ink px-5 py-2 text-sm font-medium">
            Save changes
          </button>
        </div>
        <div className="rounded-xl border border-border p-3 space-y-3">
          <p className="text-sm font-medium">Ticked items</p>
          <div className="flex flex-wrap items-center gap-2">
            <button name="op" value="listed" className={btn}>Mark Listed</button>
            <button name="op" value="instock" className={btn}>Back to In stock</button>
            <button name="op" value="remove" className={btn}>Remove from site</button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input name="pct" inputMode="numeric" placeholder="-10" aria-label="Percent to change the price by" className={box} />
            <span className="text-sm">%</span>
            <button name="op" value="reprice" className={btn}>Preview reprice</button>
            <span className="text-xs text-muted">Shows old and new prices first. Prices end in .99.</span>
          </div>
          <p className="text-xs text-muted">Reserved, sold and PC items are never changed by these buttons.</p>
        </div>
      </form>
    </div>
  );
}
