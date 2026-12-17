import type { Metadata } from "next";
import Link from "next/link";
import { listOrders } from "@/lib/adminOrders";
import { loadInventory } from "@/lib/inventory/source";
import { keepAt, refunds, sellersByType, siteVsEbay, STRIPE_FEE_FIXED, STRIPE_FEE_RATE } from "@/lib/inventory/sellers";
import { formatAUD } from "@/lib/money";
import type { Order } from "@/lib/orderLabels";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Insights" };

const card = "rounded-xl border border-border p-4 space-y-3";
const pct = (n: number) => `${Math.round(n * 100)}%`;

/** Best and slowest sellers, website versus eBay take-home, and refunds. Read only. */
export default async function Insights() {
  const [inv, orders] = await Promise.all([loadInventory(), listOrders(100).catch(() => null as Order[] | null)]);
  const types = sellersByType(inv.rows);
  const sold = types.filter((t) => t.sold > 0);
  const slow = types
    .filter((t) => t.left > 0)
    .sort((a, b) => a.sellThrough - b.sellThrough || (b.avgDays ?? 0) - (a.avgDays ?? 0))
    .slice(0, 5);
  const site = siteVsEbay(inv.rows);
  const ref = orders ? refunds(orders, inv.rows) : null;

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-3xl font-bold">Insights</h1>
        <p className="text-sm text-muted mt-1">From the Sheet and Stripe. This page only reads.</p>
      </div>

      <section className={card}>
        <h2 className="text-lg font-semibold">Best sellers by type</h2>
        {!sold.length ? (
          <p className="text-sm text-muted">No sales in the Sheet yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-muted">
                <tr>
                  <th className="py-1 pr-3">Type</th>
                  <th className="py-1 pr-3 text-right">Sold</th>
                  <th className="py-1 pr-3 text-right">Sales</th>
                  <th className="py-1 pr-3 text-right">Days to sell</th>
                  <th className="py-1 text-right">Sold of all</th>
                </tr>
              </thead>
              <tbody>
                {sold.map((t) => (
                  <tr key={t.type} className="border-t border-border">
                    <td className="py-1.5 pr-3">{t.type}</td>
                    <td className="py-1.5 pr-3 text-right tabular-nums">{t.sold}</td>
                    <td className="py-1.5 pr-3 text-right tabular-nums">{formatAUD(t.sales)}</td>
                    <td className="py-1.5 pr-3 text-right tabular-nums">{t.avgDays ?? "–"}</td>
                    <td className="py-1.5 text-right tabular-nums">{pct(t.sellThrough)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {slow.length > 0 && (
          <div className="text-sm">
            <p className="font-medium">Slowest to sell</p>
            <ul className="mt-1 space-y-0.5">
              {slow.map((t) => (
                <li key={t.type}>
                  {t.type}: {t.left} left, {pct(t.sellThrough)} sold so far
                  {t.avgDays !== null && `, ${t.avgDays} days on average`}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className={card}>
        <h2 className="text-lg font-semibold">Website versus eBay</h2>
        <p className="text-sm">
          {site.lines ? (
            <>
              Your {site.lines} website sale{site.lines === 1 ? "" : "s"} ({formatAUD(site.sales)}) kept{" "}
              <strong>{formatAUD(site.extra)}</strong> more than the same sales would have on eBay.
            </>
          ) : (
            "No website sales in the Sheet yet."
          )}
        </p>
        <table className="w-full text-sm">
          <thead className="text-left text-muted">
            <tr>
              <th className="py-1 pr-3">Sale price</th>
              <th className="py-1 pr-3 text-right">Keep on site</th>
              <th className="py-1 pr-3 text-right">Keep on eBay</th>
              <th className="py-1 text-right">Extra on site</th>
            </tr>
          </thead>
          <tbody>
            {[20, 50, 100, 250, 500].map(keepAt).map((k) => (
              <tr key={k.price} className="border-t border-border">
                <td className="py-1.5 pr-3 tabular-nums">{formatAUD(k.price)}</td>
                <td className="py-1.5 pr-3 text-right tabular-nums">{formatAUD(k.site)}</td>
                <td className="py-1.5 pr-3 text-right tabular-nums">{formatAUD(k.ebay)}</td>
                <td className="py-1.5 text-right tabular-nums font-medium">{formatAUD(k.extra)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-xs text-muted">
          Before cost and postage. Site uses Stripe&apos;s Australian card rate ({(STRIPE_FEE_RATE * 100).toFixed(1)}% +{" "}
          {formatAUD(STRIPE_FEE_FIXED)}); overseas and Amex cards cost a little more. eBay uses your 13.4% + 30c.
        </p>
      </section>

      <section className={card}>
        <h2 className="text-lg font-semibold">Refunds and cancellations</h2>
        {!ref ? (
          <p className="text-sm text-muted">Couldn&apos;t read orders from Stripe just now.</p>
        ) : !ref.lines.length ? (
          <p className="text-sm text-muted">No refunds on the last 100 website orders.</p>
        ) : (
          <>
            <p className="text-sm">
              {formatAUD(ref.total)} refunded across {ref.lines.length} order{ref.lines.length === 1 ? "" : "s"}.
              {ref.overCount > 0 ? (
                <>
                  {" "}
                  <strong>{formatAUD(ref.overCount)}</strong> of that still counts as sales in the Sheet, so take it off
                  your sales figures, or set those items back to Listed (or Removed) in Items.
                </>
              ) : (
                " None of it is still counted as a sale in the Sheet."
              )}
            </p>
            <ul className="text-sm space-y-1">
              {ref.lines.map((l) => (
                <li key={l.id}>
                  {l.ref} ({l.month}): {formatAUD(l.refunded)} {l.full ? "refunded in full" : "part refund"}
                  {l.stillSold.length > 0 && (
                    <span className="text-amber-600"> · still sold in the Sheet: {l.stillSold.join(", ")}</span>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="text-xs text-muted">
          Refunds are made in Stripe, as the{" "}
          <Link prefetch={false} href="/admin/orders" className="underline">
            Orders
          </Link>{" "}
          page explains. This page only reads them.
        </p>
      </section>
    </div>
  );
}
