import type { Metadata } from "next";
import Link from "next/link";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { listOrders } from "@/lib/adminOrders";
import { sydneyDay, type D1Like } from "@/lib/analytics";
import { loadReport, pct, verdict, type Report } from "@/lib/analyticsReport";
import { loadInventory } from "@/lib/inventory/source";
import { CountMe } from "./CountMe";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Visitors", robots: { index: false, follow: false } };

const RANGES = [7, 30, 90] as const;
const card = "rounded-xl border border-border bg-surface p-4";

function getDb(): D1Like | null {
  try {
    return ((getCloudflareContext().env as unknown as { ANALYTICS?: D1Like }).ANALYTICS ?? null);
  } catch {
    return null;
  }
}

function Tile({ label, value, note }: { label: string; value: string | number; note?: string }) {
  return (
    <div className={card}>
      <p className="text-sm text-muted">{label}</p>
      <p className="text-2xl font-semibold mt-1 tabular-nums">{value}</p>
      {note && <p className="text-xs text-muted mt-1">{note}</p>}
    </div>
  );
}

function Bars({ rows }: { rows: { label: string; value: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="text-sm text-muted">Nothing yet.</p>;
  return (
    <ul className="space-y-1.5 text-sm">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[minmax(0,10rem)_1fr_3rem] items-center gap-2">
          <span className="truncate" title={r.label}>{r.label}</span>
          <span className="h-2.5 rounded-full bg-brand/70" style={{ width: `${Math.max(2, (r.value / max) * 100)}%` }} />
          <span className="text-right tabular-nums">{r.value}</span>
        </li>
      ))}
    </ul>
  );
}

function Daily({ r }: { r: Report }) {
  const max = Math.max(1, ...r.daily.map((d) => d.visits));
  const short = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-AU", { day: "numeric", month: "short", timeZone: "UTC" });
  return (
    <div>
      <div className="flex items-end gap-[2px] h-32" role="img" aria-label="Visits per day">
        {r.daily.map((d) => (
          <div key={d.day} className="flex-1 h-full flex flex-col justify-end" title={`${short(d.day)}: ${d.visits} visits, ${d.views} page views`}>
            <div className="rounded-t bg-brand/80" style={{ height: `${(d.visits / max) * 100}%`, minHeight: d.visits ? 3 : 1 }} />
          </div>
        ))}
      </div>
      <div className="flex justify-between text-xs text-muted mt-1">
        <span>{short(r.from)}</span>
        <span>busiest day: {max} visits</span>
        <span>{short(r.to)}</span>
      </div>
    </div>
  );
}

/** Visits, the shopping funnel and the most-looked-at items: is it traffic or the products? */
export default async function Visitors({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const { days: raw } = await searchParams;
  const days = RANGES.find((d) => String(d) === raw) ?? 30;
  const db = getDb();
  const today = sydneyDay();
  const [report, inv, orders] = await Promise.all([
    db ? loadReport(db, today, days).catch((e: unknown) => (console.error("visitors report", e), null)) : Promise.resolve(null),
    loadInventory().catch(() => null),
    listOrders(100).catch(() => null),
  ]);

  const from = report?.from ?? today;
  const paid = (orders ?? []).filter((o) => !o.test && new Date(o.created * 1000).toLocaleDateString("en-CA", { timeZone: "Australia/Sydney" }) >= from);
  const rows = new Map((inv?.rows ?? []).map((r) => [r.sku.toUpperCase(), r]));
  const nameOf = (sku: string) => rows.get(sku)?.item ?? sku;
  const v = report ? verdict(report, paid.length) : null;
  const tone =
    v?.kind === "healthy" ? "border-emerald-400 bg-emerald-400/10" : v?.kind === "no-data" ? "border-border bg-surface" : "border-amber-400 bg-amber-400/10";

  return (
    <div className="space-y-8 max-w-4xl">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold">Visitors</h1>
        <p className="text-muted text-sm">
          Counted by the site itself, free and cookie-free. A visit is one person on one day (counted again the next day). Bots, branch
          previews and /admin are left out.
        </p>
        <div className="flex gap-2 text-sm">
          {RANGES.map((d) => (
            <Link
              key={d}
              prefetch={false}
              href={`/admin/visitors?days=${d}`}
              className={`rounded-full border px-4 py-1.5 ${d === days ? "border-brand text-brand" : "border-border hover:border-brand"}`}
            >
              Last {d} days
            </Link>
          ))}
        </div>
        <CountMe />
      </div>

      {!report ? (
        <p className={card}>
          The visitor database isn&apos;t connected here (the ANALYTICS binding is missing, or this is local dev). On the live site it
          comes from wrangler.jsonc.
        </p>
      ) : (
        <>
          {v && (
            <section className={`rounded-xl border p-4 ${tone}`} aria-label="Traffic or products?">
              <p className="text-sm text-muted">Traffic or products?</p>
              <p className="text-xl font-semibold mt-1">{v.title}</p>
              <p className="text-sm mt-1">{v.detail}</p>
            </section>
          )}

          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Tile label="Visits" value={report.visits} note={`${(report.visits / days).toFixed(1)} a day`} />
            <Tile label="Page views" value={report.pageViews} note={report.visits ? `${(report.pageViews / report.visits).toFixed(1)} pages a visit` : undefined} />
            <Tile label="♡ Wishlist saves" value={report.saves} note={`${report.funnel.saved} visits saved something`} />
            <Tile label="Website orders" value={paid.length} note={`since ${from}`} />
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-semibold">Shopping funnel</h2>
            <p className="text-sm text-muted">Each step counts visits that did it at least once. Typical small shops: about 6% add to cart, about 2% buy.</p>
            <Bars
              rows={[
                { label: "Visited the site", value: report.visits },
                { label: "Looked at an item", value: report.funnel.viewedProduct },
                { label: "♡ Saved an item", value: report.funnel.saved },
                { label: "Added to cart", value: report.funnel.addedToCart },
                { label: "Started checkout", value: report.funnel.startedCheckout },
                { label: "Paid (orders)", value: paid.length },
              ]}
            />
            {report.visits > 0 && (
              <p className="text-sm">
                {pct(report.funnel.viewedProduct / report.visits)} looked at an item, {pct(report.funnel.addedToCart / report.visits)} added to
                cart, {pct(paid.length / report.visits)} bought.
              </p>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-semibold">Visits per day</h2>
            <Daily r={report} />
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-semibold">Most looked-at items</h2>
            <p className="text-sm text-muted">Lots of looks but no saves or cart adds usually means the price or photo isn&apos;t landing.</p>
            {report.products.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-muted">
                    <tr>
                      <th className="py-1 pr-3 font-normal">Item</th>
                      <th className="py-1 px-2 font-normal text-right">People</th>
                      <th className="py-1 px-2 font-normal text-right">♡</th>
                      <th className="py-1 px-2 font-normal text-right">Cart</th>
                      <th className="py-1 pl-2 font-normal text-right">Price</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.products.map((p) => {
                      const row = rows.get(p.sku);
                      const cold = p.viewers >= 5 && p.saves === 0 && p.carts === 0;
                      return (
                        <tr key={p.sku} className="border-t border-border">
                          <td className="py-1.5 pr-3">
                            <Link prefetch={false} href={`/admin/items?show=all&q=${encodeURIComponent(p.sku)}`} className="hover:text-brand">
                              {nameOf(p.sku)}
                            </Link>{" "}
                            <span className="text-muted">{p.sku}</span>
                            {row && row.status.toLowerCase() === "sold" && <span className="ml-1 text-xs text-muted">(sold)</span>}
                            {cold && <span className="ml-1 text-xs text-amber-400">looked at, not wanted</span>}
                          </td>
                          <td className="py-1.5 px-2 text-right tabular-nums">{p.viewers}</td>
                          <td className="py-1.5 px-2 text-right tabular-nums">{p.saves}</td>
                          <td className="py-1.5 px-2 text-right tabular-nums">{p.carts}</td>
                          <td className="py-1.5 pl-2 text-right tabular-nums">{row?.listPrice != null ? `$${row.listPrice.toFixed(2)}` : ""}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-muted">No item views yet.</p>
            )}
          </section>

          <div className="grid gap-6 md:grid-cols-2">
            <section className="space-y-3">
              <h2 className="text-xl font-semibold">Where visits come from</h2>
              <Bars rows={report.sources.map((s) => ({ label: s.source, value: s.visits }))} />
            </section>
            <section className="space-y-3">
              <h2 className="text-xl font-semibold">First page seen</h2>
              <Bars rows={report.landing.map((l) => ({ label: l.path, value: l.visits }))} />
            </section>
            <section className="space-y-3">
              <h2 className="text-xl font-semibold">Devices</h2>
              <Bars rows={report.devices.map((d) => ({ label: d.device, value: d.visits }))} />
            </section>
            <section className="space-y-3">
              <h2 className="text-xl font-semibold">What people searched for</h2>
              <Bars rows={report.searches.map((s) => ({ label: s.q, value: s.n }))} />
            </section>
          </div>
        </>
      )}
    </div>
  );
}
