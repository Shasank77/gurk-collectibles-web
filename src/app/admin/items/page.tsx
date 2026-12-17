import type { Metadata } from "next";
import Link from "next/link";
import { findStockImages, updateListing } from "../actions";
import { EditForm } from "./EditForm";
import { CopyCaption } from "./CopyCaption";
import { CopyText } from "./CopyText";
import { isPublic, productUrl, toProduct, withSale } from "@/lib/catalogue";
import { freeShippingOver } from "@/lib/checkout";
import { igCaption } from "@/lib/igCaption";
import { ebayDescription, ebayTitle } from "@/lib/ebayCopy";
import { openCheckoutSkus } from "@/lib/adminOrders";
import { ebayFee } from "@/lib/inventory/fees";
import { isKept, isRemoved, isSold } from "@/lib/inventory/metrics";
import type { InventoryRow } from "@/lib/inventory/parse";
import { loadInventory } from "@/lib/inventory/source";
import { formatAUD } from "@/lib/money";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Items" };

type Props = { searchParams: Promise<{ q?: string; show?: string; msg?: string }> };

const input = "rounded-lg border border-border bg-background px-3 py-2 text-base w-28";
const btn = "rounded-full border border-border px-4 py-2 text-sm hover:border-brand";

const photoList = (s: string) => s.split(/[\s,]+/).filter((u) => /^https:\/\//.test(u));

const open = (r: InventoryRow) => !isSold(r) && !isRemoved(r);

/** The filter chips: id goes in ?show=. */
const FILTERS: { id: string; label: string; test: (r: InventoryRow) => boolean }[] = [
  { id: "open", label: "Not sold", test: open },
  { id: "listed", label: "Listed", test: (r) => r.status.toLowerCase() === "listed" },
  { id: "instock", label: "In stock", test: (r) => r.status.toLowerCase() === "in stock" },
  { id: "reserved", label: "Reserved", test: (r) => r.status.toLowerCase() === "reserved" },
  { id: "nophoto", label: "No photo", test: (r) => open(r) && !isKept(r) && photoList(r.photos).length === 0 },
  { id: "nocost", label: "No cost", test: (r) => open(r) && !isKept(r) && r.cost === null },
  { id: "sold", label: "Sold", test: isSold },
  { id: "removed", label: "Removed", test: isRemoved },
  { id: "all", label: "All", test: () => true },
];

/** The price doesn't cover what you paid plus the eBay fee (only when cost is filled in). */
const underCost = (r: InventoryRow) => r.listPrice !== null && r.cost !== null && r.listPrice < r.cost + ebayFee(r.listPrice);

export default async function Items({ searchParams }: Props) {
  const { q = "", show = "open", msg } = await searchParams;
  const inv = await loadInventory();
  const needle = q.trim().toLowerCase();
  const filter = FILTERS.find((f) => f.id === show) ?? FILTERS[0];
  const rows = inv.rows
    .filter(filter.test)
    .filter((r) => !needle || `${r.sku} ${r.item} ${r.type}`.toLowerCase().includes(needle))
    .sort((a, b) => (b.listPrice ?? b.marketValue ?? 0) - (a.listPrice ?? a.marketValue ?? 0))
    .slice(0, 100);
  const stockLeft = inv.rows.filter((r) => !isSold(r) && !isRemoved(r) && !r.photos && !r.stockImage && /card|sealed/i.test(r.type) && !/\(JP\)/.test(r.item)).length;
  const back = `/admin/items?q=${encodeURIComponent(q)}&show=${filter.id}`;
  // Which Reserved rows an open checkout still holds (null if Stripe can't be read).
  const held = rows.some((r) => r.status.toLowerCase() === "reserved") ? await openCheckoutSkus().catch(() => null) : null;
  const chip = (id: string) => `/admin/items?${q ? `q=${encodeURIComponent(q)}&` : ""}show=${id}`;

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold">Items</h1>
      {msg && <p className="rounded-lg border border-border bg-surface p-3 text-sm">{msg}</p>}
      {inv.source === "sample" && <p className="text-sm text-brand">Sample data: changes need the Sheet connected.</p>}

      <form className="flex flex-wrap gap-2" action="/admin/items">
        <input name="q" defaultValue={q} placeholder="Search SKU or name" className="flex-1 min-w-48 rounded-lg border border-border bg-surface px-3 py-2 text-base" />
        <input type="hidden" name="show" value={filter.id} />
        <button className={btn}>Search</button>
      </form>
      <nav className="flex flex-wrap gap-2 text-sm" aria-label="Filter items">
        {FILTERS.map((f) => (
          <Link key={f.id} prefetch={false} href={chip(f.id)} className={`rounded-full border px-3 py-1 hover:border-brand ${f.id === filter.id ? "border-brand bg-brand/10" : "border-border"}`}>
            {f.label}
          </Link>
        ))}
      </nav>
      <form action={findStockImages} className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="back" value={back} />
        <button className={btn}>Find stock images</button>
        <span className="text-xs text-muted">
          Official images for English singles (Pokémon TCG API first, TCGplayer when it has none) and sealed product (TCGplayer via TCGCSV). Only clean set + number matches are used; Japanese items are skipped with no photos ({stockLeft} without a photo or stock image). Your own photos always show instead.
        </span>
      </form>
      <p className="text-xs text-muted">Showing {rows.length} items, highest value first.</p>

      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.sku} className="rounded-xl border border-border bg-surface">
            <details>
              <summary className="cursor-pointer list-none p-3 flex items-start gap-3">
                <span className="flex-1 min-w-0">
                  <span className="block font-medium">{r.item}</span>
                  <span className="block text-xs text-muted">
                    {r.sku} · {r.status} · {r.condition}
                    {r.photos ? ` · ${photoList(r.photos).length} photo(s)` : /^https:/.test(r.stockImage) ? " · stock image only" : " · no photos"}
                  </span>
                  {underCost(r) && !isSold(r) && (
                    <span className="block text-xs text-amber-300">Price is below cost + eBay fee ({formatAUD(r.cost! + ebayFee(r.listPrice!))})</span>
                  )}
                  {r.status.toLowerCase() === "reserved" && held && (
                    <span className={`block text-xs ${held.has(r.sku.toUpperCase()) ? "text-muted" : "text-amber-300"}`}>
                      {held.has(r.sku.toUpperCase())
                        ? "Held by a checkout that's still open. Leave it."
                        : "Stuck: no open checkout holds it. Open it and press Mark Listed or Back to In stock to put it back on sale."}
                    </span>
                  )}
                </span>
                <span className="text-sm tabular-nums text-right whitespace-nowrap">
                  {r.listPrice !== null ? formatAUD(r.listPrice) : <span className="text-muted">no price</span>}
                  {r.soldPrice !== null && <span className="block text-xs text-muted">sold {formatAUD(r.soldPrice)}</span>}
                </span>
              </summary>
              <div className="border-t border-border p-3 space-y-3">
                <form action={updateListing} className="flex flex-wrap items-end gap-2">
                  <input type="hidden" name="sku" value={r.sku} />
                  <input type="hidden" name="back" value={back} />
                  <label className="space-y-1 text-sm">
                    <span className="block text-muted">List price</span>
                    <input name="listPrice" inputMode="decimal" defaultValue={r.listPrice ?? ""} placeholder={r.marketValue ? String(Math.round(r.marketValue)) : ""} className={input} />
                  </label>
                  <button name="op" value="price" className={btn}>Save price</button>
                  {r.status !== "Listed" && <button name="op" value="listed" className={btn}>Mark Listed</button>}
                  {r.status !== "In stock" && !isSold(r) && <button name="op" value="instock" className={btn}>Back to In stock</button>}
                  {!/keep/i.test(r.status) && !isSold(r) && !isRemoved(r) && <button name="op" value="keep" className={btn}>Keep (PC)</button>}
                </form>
                <form action={updateListing} className="flex flex-wrap items-center gap-2">
                  <input type="hidden" name="sku" value={r.sku} />
                  <input type="hidden" name="back" value={back} />
                  <button name="op" value="duplicate" className={btn}>+ Add another unit</button>
                  {isRemoved(r) ? (
                    <button name="op" value="restore" className={btn}>Put back on the site</button>
                  ) : (
                    !isSold(r) && <button name="op" value="remove" className={btn}>Remove from site</button>
                  )}
                  <span className="text-xs text-muted">
                    {isRemoved(r) ? "Hidden from the website. The row stays in the Sheet." : "Another unit copies this item as a new In stock row."}
                  </span>
                </form>
                <details className="rounded-lg border border-border p-3">
                  <summary className="cursor-pointer text-sm font-medium">Edit name, description and photos</summary>
                  <div className="pt-3">
                    <EditForm sku={r.sku} item={r.item} condition={r.condition} description={r.description} photos={photoList(r.photos)} />
                  </div>
                </details>
                {!isSold(r) && (
                  <form action={updateListing} className="flex flex-wrap items-end gap-2">
                    <input type="hidden" name="sku" value={r.sku} />
                    <input type="hidden" name="back" value={back} />
                    <input type="hidden" name="op" value="sold" />
                    <label className="space-y-1 text-sm">
                      <span className="block text-muted">Sold for</span>
                      <input name="soldPrice" inputMode="decimal" defaultValue={r.listPrice ?? ""} className={input} required />
                    </label>
                    <label className="space-y-1 text-sm">
                      <span className="block text-muted">Postage cost</span>
                      <input name="postage" inputMode="decimal" className={input} />
                    </label>
                    <label className="space-y-1 text-sm">
                      <span className="block text-muted">Sold on</span>
                      <select name="channel" className="rounded-lg border border-border bg-background px-3 py-2">
                        <option value="ebay">eBay</option>
                        <option value="paypal">PayPal G&amp;S</option>
                        <option value="cash">Cash / PayID</option>
                      </select>
                    </label>
                    <button className="rounded-full bg-brand text-brand-ink px-4 py-2 text-sm">Mark Sold</button>
                  </form>
                )}
                {!isSold(r) && <p className="text-xs text-muted">Sold off eBay? End the eBay listing today too (rule C5).</p>}
                {isPublic(r) && (
                  <CopyCaption caption={igCaption(withSale(toProduct(r), inv.sales), productUrl(toProduct(r)), freeShippingOver())} />
                )}
                {!isSold(r) && !isRemoved(r) && (
                  <div className="flex flex-wrap gap-2">
                    <CopyText text={ebayTitle(toProduct(r))} label="Copy eBay title" done="Title copied" />
                    <CopyText text={ebayDescription(toProduct(r))} label="Copy eBay description" done="Description copied" />
                  </div>
                )}
              </div>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
