import type { Metadata } from "next";
import { addSale, changeSale } from "./actions";
import { isPublic, toProduct, withSale } from "@/lib/catalogue";
import { loadInventory } from "@/lib/inventory/source";
import { formatAUD } from "@/lib/money";
import { SALE_CATEGORIES, saleState, sydneyDay, targetsText, type Sale } from "@/lib/sales";
import type { InventoryRow } from "@/lib/inventory/parse";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sales" };

type Props = { searchParams: Promise<{ msg?: string }> };

const field = "rounded-lg border border-border bg-background px-3 py-2 text-base";
const btn = "rounded-full border border-border px-4 py-1.5 text-sm hover:border-brand";
const stateLabel = { running: "Running now", scheduled: "Scheduled", ended: "Ended" } as const;

/** What the sale does to the shop: items covered and a few examples, as on its first day. */
function preview(rows: InventoryRow[], s: Sale, today: string) {
  const day = s.starts && s.starts > today ? s.starts : today;
  const hits = rows
    .filter(isPublic)
    .map((r) => withSale(toProduct(r), [{ ...s, ends: "" }], day))
    .filter((p) => p.wasPrice !== undefined);
  const off = hits.reduce((a, p) => a + (p.wasPrice! - p.price!), 0);
  const examples = [...hits].sort((a, b) => b.wasPrice! - a.wasPrice!).slice(0, 3);
  return { count: hits.length, off, examples };
}

const when = (s: Sale) =>
  `${s.starts ? `from ${s.starts}` : "from now"} ${s.ends ? `to ${s.ends} (inclusive)` : "until you end it"}`;

export default async function Sales({ searchParams }: Props) {
  const { msg } = await searchParams;
  const inv = await loadInventory();
  const today = sydneyDay();
  return (
    <div className="space-y-8 max-w-3xl">
      <div>
        <h1 className="text-3xl font-bold">Sales</h1>
        <p className="text-sm text-muted mt-1">
          Take a percentage off the whole shop, some categories or some items, between two dates (Sydney time). The shop
          shows the sale price with the normal price crossed out, and checkout charges the sale price. When two sales
          cover an item, the bigger discount wins. Sales are kept in the Sheet&apos;s &quot;Sales&quot; tab.
        </p>
      </div>
      {msg && <p className="rounded-lg border border-border bg-surface p-3 text-sm">{msg}</p>}
      {inv.source === "sample" && <p className="text-sm text-brand">Sample data: saving needs the Sheet connected.</p>}

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Your sales</h2>
        {!inv.sales.length && <p className="text-muted text-sm">No sales yet.</p>}
        {inv.sales.map((s, i) => {
          const state = saleState(s, today);
          const p = preview(inv.rows, s, today);
          return (
            <div key={i} className={`rounded-xl border p-4 space-y-2 ${state === "running" ? "border-brand" : "border-border"}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-semibold">
                  {s.name}: {s.percent}% off {s.all ? "everything" : targetsText(s)}
                  {s.except.length ? `, except ${s.except.join(", ")}` : ""}
                </p>
                <span className={`text-xs rounded-full px-2 py-0.5 ${state === "running" ? "bg-brand text-brand-ink" : "border border-border text-muted"}`}>
                  {stateLabel[state]}
                </span>
              </div>
              <p className="text-sm text-muted">
                {when(s)}. Covers {p.count} item{p.count === 1 ? "" : "s"}, {formatAUD(p.off)} off in total.
                {p.examples.length > 0 &&
                  ` E.g. ${p.examples.map((e) => `${e.name} ${formatAUD(e.wasPrice!)} → ${formatAUD(e.price!)}`).join("; ")}.`}
              </p>
              <form action={changeSale} className="flex gap-2">
                <input type="hidden" name="index" value={i} />
                <input type="hidden" name="name" value={s.name} />
                {state !== "ended" && (
                  <button name="op" value="end" className={btn}>
                    End now
                  </button>
                )}
                <button name="op" value="delete" className={btn}>
                  Delete
                </button>
              </form>
            </div>
          );
        })}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">New sale</h2>
        <form action={addSale} className="rounded-xl border border-border p-4 space-y-4">
          <div className="grid sm:grid-cols-[1fr_8rem] gap-3">
            <label className="space-y-1 text-sm">
              <span>Name (shown to shoppers)</span>
              <input name="name" required maxLength={60} placeholder="Christmas sale" className={`${field} w-full`} />
            </label>
            <label className="space-y-1 text-sm">
              <span>% off</span>
              <input name="percent" required inputMode="decimal" placeholder="15" className={`${field} w-full`} />
            </label>
          </div>
          <fieldset className="space-y-2 text-sm">
            <legend className="mb-1">Applies to</legend>
            <label className="flex items-center gap-2">
              <input type="radio" name="scope" value="all" defaultChecked /> Whole shop
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" name="scope" value="categories" /> These categories:
            </label>
            <div className="flex flex-wrap gap-3 pl-6">
              {SALE_CATEGORIES.map((c) => (
                <label key={c.slug} className="flex items-center gap-1.5">
                  <input type="checkbox" name="categories" value={c.slug} /> {c.name}
                </label>
              ))}
            </div>
            <label className="flex items-center gap-2">
              <input type="radio" name="scope" value="items" /> These items (SKUs, comma-separated; S003 covers every unit):
            </label>
            <input name="items" placeholder="S013, P055" className={`${field} w-full ml-6 max-w-[calc(100%-1.5rem)]`} />
          </fieldset>
          <label className="block space-y-1 text-sm">
            <span>Except (optional SKUs or categories)</span>
            <input name="except" placeholder="S003" className={`${field} w-full`} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-sm">
              <span>Starts (blank = now)</span>
              <input type="date" name="starts" className={`${field} w-full`} />
            </label>
            <label className="space-y-1 text-sm">
              <span>Ends, last day (blank = until you end it)</span>
              <input type="date" name="ends" className={`${field} w-full`} />
            </label>
          </div>
          <button className="rounded-full bg-brand text-brand-ink px-6 py-2.5 font-medium">Save sale</button>
        </form>
      </section>
    </div>
  );
}
