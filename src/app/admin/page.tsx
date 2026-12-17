import type { Metadata } from "next";
import Link from "next/link";
import { listOrders, openCheckoutSkus } from "@/lib/adminOrders";
import { todayStrip } from "@/lib/adminToday";
import { formatAUD } from "@/lib/money";
import { byType, coinsLeft, lotCandidates, salesVsPlan, todaysPicks, totals } from "@/lib/inventory/metrics";
import { COIN_EXIT_DEADLINE, DAILY_LISTING_COUNT, LOT_THRESHOLD } from "@/lib/inventory/plan";
import { loadInventory, type Inventory } from "@/lib/inventory/source";
import { HIGH_VALUE_CHECK, HIGH_VALUE_SHIP, highValueToPack } from "@/lib/shipping";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Dashboard", robots: { index: false, follow: false } };

const pct = (n: number) => `${Math.round(n * 100)}%`;
const monthName = (ym: string) =>
  new Date(`${ym}-01T00:00:00`).toLocaleDateString("en-AU", { month: "short", year: "numeric" });
const sydneyTime = (iso: string) =>
  iso ? new Date(iso).toLocaleString("en-AU", { timeZone: "Australia/Sydney", dateStyle: "medium", timeStyle: "short" }) : "unknown";

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-xl border border-border bg-surface p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="text-2xl font-semibold mt-1 tabular-nums">{value}</p>
      {note && <p className="text-xs text-muted mt-1">{note}</p>}
    </div>
  );
}

function TodayStrip({ items }: { items: ReturnType<typeof todayStrip> }) {
  return (
    <section aria-label="Today" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {items.map((i) => (
        <Link
          key={i.id}
          prefetch={false}
          href={i.href}
          className={`rounded-xl border p-4 hover:border-brand ${i.urgent ? "border-amber-400 bg-amber-400/10" : "border-border bg-surface"}`}
        >
          <p className="text-sm text-muted">{i.label}</p>
          <p className="text-3xl font-semibold mt-1 tabular-nums">{i.count}</p>
          <p className="text-xs text-muted mt-1">{i.note}</p>
        </Link>
      ))}
    </section>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-xl font-semibold">{title}</h2>
        {note && <p className="text-sm text-muted">{note}</p>}
      </div>
      {children}
    </section>
  );
}

export default async function Dashboard() {
  // Orders and open checkouts come from Stripe; if Stripe is down the rest of the dashboard still loads.
  const ordersP = listOrders().catch(() => null);
  const openP = openCheckoutSkus().catch(() => null);
  let inv: Inventory;
  try {
    inv = await loadInventory();
  } catch (e) {
    return (
      <div className="space-y-2">
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <p className="rounded-xl border border-brand p-4">Couldn&apos;t read the Inventory Sheet: {(e as Error).message}</p>
      </div>
    );
  }

  const { rows } = inv;
  const [orders, openSkus] = await Promise.all([ordersP, openP]);
  const today = todayStrip(orders, rows, openSkus);
  const t = totals(rows);
  const types = byType(rows);
  const plan = salesVsPlan(rows);
  const picks = todaysPicks(rows);
  const lots = lotCandidates(rows);
  const coins = coinsLeft(rows);
  const toPack = highValueToPack(rows, new Date());
  const maxTarget = Math.max(...plan.map((m) => Math.max(m.target, m.sales)), 1);
  const maxTypeValue = Math.max(...types.map((x) => x.stockValue), 1);

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <p className="text-sm text-muted">
          {inv.source === "sheet" ? "Live from the Inventory Sheet" : "Sample data (Sheet not connected yet)"} · updated {sydneyTime(inv.updatedAt)}
        </p>
      </div>

      <TodayStrip items={today} />
      {!orders && <p className="text-sm text-muted">Couldn&apos;t read orders from Stripe just now, so order counts are missing.</p>}

      {toPack.length > 0 && (
        <section className="rounded-xl border-2 border-amber-400 bg-amber-400/10 p-4 space-y-2">
          <h2 className="text-lg font-semibold">⚠ High-value website orders (last 14 days)</h2>
          <p className="text-sm">
            {HIGH_VALUE_CHECK}. Send as <strong>{HIGH_VALUE_SHIP}</strong>.
          </p>
          <ul className="text-sm space-y-1">
            {toPack.map((r) => (
              <li key={r.sku} className="flex flex-wrap gap-x-3">
                <span className="font-mono">{r.sku}</span>
                <span>{r.item}</span>
                {r.soldPrice !== null && <span className="tabular-nums">{formatAUD(r.soldPrice)}</span>}
                <span className="text-muted">sold {r.soldDate}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Tile label="Stock at market value" value={formatAUD(t.stockValue)} note={`${t.stockLines} lines in stock`} />
        <Tile label="Sales" value={formatAUD(t.sales)} note={`${t.soldLines} lines sold`} />
        <Tile
          label="Profit after fees and GST"
          value={formatAUD(t.profit)}
          note={t.soldMissingCost ? `${t.soldMissingCost} sold lines have no cost, so this is too high` : `Fees ${formatAUD(t.fees)} · GST ${formatAUD(t.gstOnSales)}`}
        />
        <Tile label="Sell-through" value={pct(t.sellThrough)} note="Sold lines out of all lines" />
        <Tile label="Coins left" value={formatAUD(coins.value)} note={`${coins.lines} lines · exit by ${new Date(COIN_EXIT_DEADLINE).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })}`} />
      </div>

      <Section title={`Today's ${DAILY_LISTING_COUNT} to list`} note="Highest-value In stock items first (rule L4). Price is market value until you set a list price.">
        {picks.length === 0 ? (
          <p className="text-muted">Nothing In stock over {formatAUD(LOT_THRESHOLD)}. Time to bundle lots.</p>
        ) : (
          <ol className="space-y-2">
            {picks.map((p, i) => (
              <li key={p.row.sku} className="rounded-xl border border-border bg-surface p-3 sm:flex sm:items-center sm:gap-4">
                <div className="flex-1 min-w-0">
                  <p className="font-medium">
                    <span className="text-muted tabular-nums">{i + 1}.</span> {p.row.item}
                  </p>
                  <p className="text-xs text-muted">{p.row.sku} · {p.row.type} · {p.row.condition}</p>
                </div>
                <dl className="mt-2 sm:mt-0 grid grid-cols-4 gap-3 text-sm tabular-nums sm:w-[26rem]">
                  <div><dt className="text-xs text-muted">Price</dt><dd className="font-semibold">{formatAUD(p.price)}</dd></div>
                  <div><dt className="text-xs text-muted">eBay fee</dt><dd>{formatAUD(p.fee)}</dd></div>
                  <div><dt className="text-xs text-muted">GST</dt><dd>{formatAUD(p.gst)}</dd></div>
                  <div><dt className="text-xs text-muted">Take-home</dt><dd className="font-semibold">{formatAUD(p.takeHome)}</dd></div>
                </dl>
              </li>
            ))}
          </ol>
        )}
        <p className="text-sm text-muted">
          Also: {lots.lines} In stock lines under {formatAUD(LOT_THRESHOLD)} ({formatAUD(lots.value)}) go out as lots and bundles (rule S5).
        </p>
      </Section>

      <Section title="Sales against the sell-down plan" note="Sales including GST by sold-date month. The outline is the month's target.">
        <div className="space-y-2">
          {plan.map((m) => (
            <div key={m.month} className="grid grid-cols-[5.5rem_1fr] sm:grid-cols-[6.5rem_1fr_11rem] items-center gap-3 text-sm">
              <span className="text-muted">{monthName(m.month)}</span>
              <div
                className="relative h-6 rounded border border-border bg-background"
                style={{ width: `${(m.target / maxTarget) * 100}%` }}
                title={`${monthName(m.month)}: ${formatAUD(m.sales)} of ${formatAUD(m.target)} (${m.soldLines} sold)`}
              >
                <div
                  className="absolute inset-y-0 left-0 rounded bg-brand"
                  style={{ width: `${Math.min(m.sales / m.target, 1) * 100}%` }}
                />
              </div>
              <span className="col-start-2 sm:col-start-auto tabular-nums">
                {formatAUD(m.sales)} <span className="text-muted">of {formatAUD(m.target)} · {pct(m.sales / m.target)}</span>
              </span>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Stock and sales by type">
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full text-sm tabular-nums">
            <thead className="text-left text-muted">
              <tr>
                {["Type", "In stock", "Stock value", "Cost", "Sold", "Sell-through", "Sales", "Profit"].map((h) => (
                  <th key={h} className="px-3 py-2 font-normal whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {types.map((x) => (
                <tr key={x.type} className="border-t border-border">
                  <td className="px-3 py-2 whitespace-nowrap font-medium">{x.type}</td>
                  <td className="px-3 py-2">{x.stockLines}</td>
                  <td className="px-3 py-2 min-w-40">
                    <div className="flex items-center gap-2">
                      <span className="w-20">{formatAUD(x.stockValue)}</span>
                      <span className="h-2 rounded-sm bg-brand" style={{ width: `${(x.stockValue / maxTypeValue) * 5}rem` }} aria-hidden />
                    </div>
                  </td>
                  <td className="px-3 py-2">{formatAUD(x.stockCost)}</td>
                  <td className="px-3 py-2">{x.soldLines}</td>
                  <td className="px-3 py-2">{pct(x.sellThrough)}</td>
                  <td className="px-3 py-2">{formatAUD(x.sales)}</td>
                  <td className="px-3 py-2">{formatAUD(x.profit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {t.stockCost === 0 && (
          <p className="text-sm text-muted">Cost is blank for most stock. Add what you paid in the Sheet to see real profit.</p>
        )}
      </Section>
    </div>
  );
}
