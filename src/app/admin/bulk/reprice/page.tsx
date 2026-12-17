import type { Metadata } from "next";
import Link from "next/link";
import { confirmReprice } from "../actions";
import { pctPrice, unitsWithPrice } from "@/lib/inventory/bulk";
import { ebayFee } from "@/lib/inventory/fees";
import { loadInventory } from "@/lib/inventory/source";
import { formatAUD } from "@/lib/money";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Preview reprice" };

type Props = { searchParams: Promise<{ pct?: string; skus?: string }> };

/** Old and new prices for the ticked items. Nothing is written until Confirm is pressed. */
export default async function Reprice({ searchParams }: Props) {
  const { pct: p = "", skus = "" } = await searchParams;
  const pct = Number(p);
  const wanted = skus.split(",").map((s) => s.trim().toUpperCase()).filter(Boolean).slice(0, 100);
  const { rows } = await loadInventory();
  const picked = wanted.map((s) => rows.find((r) => r.sku.toUpperCase() === s)).filter((r) => r !== undefined);
  const priced = picked.filter((r) => r.listPrice !== null);
  const noPrice = picked.filter((r) => r.listPrice === null);
  const ok = Number.isFinite(pct) && pct !== 0;

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold">Preview reprice {ok && `(${pct > 0 ? "+" : ""}${pct}%)`}</h1>
      <p className="text-sm text-muted">Nothing has changed yet. Check the new prices, then press Confirm.</p>
      {!ok || !priced.length ? (
        <p className="text-sm">Nothing to reprice. <Link href="/admin/bulk" className="underline">Back to Bulk edit</Link></p>
      ) : (
        <form action={confirmReprice} className="space-y-4">
          <input type="hidden" name="pct" value={pct} />
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-sm">
              <thead className="bg-surface text-left text-muted">
                <tr>
                  <th className="p-2">Item</th>
                  <th className="p-2 text-right">Now</th>
                  <th className="p-2 text-right">New</th>
                  <th className="p-2">Check</th>
                </tr>
              </thead>
              <tbody>
                {priced.map((r) => {
                  const to = pctPrice(r.listPrice!, pct);
                  const units = unitsWithPrice(rows, r).length;
                  const under = r.cost !== null && to < r.cost + ebayFee(to);
                  return (
                    <tr key={r.sku} className="border-t border-border">
                      <td className="p-2">
                        <input type="hidden" name="sku" value={r.sku} />
                        <input type="hidden" name={`was:${r.sku}`} value={r.listPrice!} />
                        <span className="block">{r.item}</span>
                        <span className="text-xs text-muted">{r.sku}{units > 1 && ` · ${units} units move together`}</span>
                      </td>
                      <td className="p-2 text-right tabular-nums">{formatAUD(r.listPrice!)}</td>
                      <td className="p-2 text-right tabular-nums font-medium">{formatAUD(to)}</td>
                      <td className="p-2 text-xs text-amber-300">{under && "Below cost + eBay fee"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {noPrice.length > 0 && <p className="text-xs text-muted">No list price, left out: {noPrice.map((r) => r.sku).join(", ")}.</p>}
          <div className="flex gap-2">
            <button className="rounded-full bg-brand text-brand-ink px-5 py-2 text-sm font-medium">Confirm new prices</button>
            <Link href="/admin/bulk" className="rounded-full border border-border px-4 py-2 text-sm">Cancel</Link>
          </div>
        </form>
      )}
    </div>
  );
}
