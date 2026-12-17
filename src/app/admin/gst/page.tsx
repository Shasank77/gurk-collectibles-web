import type { Metadata } from "next";
import Link from "next/link";
import { gstForQuarter, quarterOf, recentQuarters } from "@/lib/inventory/gst";
import { loadInventory } from "@/lib/inventory/source";
import { formatAUD } from "@/lib/money";
import { sydneyDay } from "@/lib/sales";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "GST and BAS" };

type Props = { searchParams: Promise<{ q?: string }> };

const btn = "rounded-full border border-border px-4 py-1.5 text-sm hover:border-brand whitespace-nowrap";

function Tile({ label, value, note, strong }: { label: string; value: string; note: string; strong?: boolean }) {
  return (
    <div className={`rounded-xl border p-4 ${strong ? "border-brand" : "border-border"} bg-surface`}>
      <p className="text-sm text-muted">{label}</p>
      <p className="text-2xl font-semibold mt-1 tabular-nums">{value}</p>
      <p className="text-xs text-muted mt-1">{note}</p>
    </div>
  );
}

export default async function Gst({ searchParams }: Props) {
  const { q = "" } = await searchParams;
  const today = sydneyDay();
  const quarters = recentQuarters(today);
  const quarter = quarters.find((x) => x.id === q) ?? quarterOf(today);
  const { rows } = await loadInventory();
  const g = gstForQuarter(rows, quarter);

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-3xl font-bold">GST and BAS</h1>
        <p className="text-sm text-muted">From sold items in the Inventory Sheet, by sold date. An estimate to check before you lodge, not the BAS itself.</p>
      </div>

      <nav className="flex flex-wrap gap-2 text-sm">
        {quarters.map((x) => (
          <Link key={x.id} prefetch={false} href={`/admin/gst?q=${x.id}`} className={`${btn} ${x.id === quarter.id ? "border-brand" : ""}`}>
            {x.label}
          </Link>
        ))}
      </nav>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Tile label="G1 Total sales" value={formatAUD(g.g1)} note={`${g.lines.length} items sold, GST included`} />
        <Tile label="1A GST on sales" value={formatAUD(g.gstOnSales)} note="1/11 of each sale" />
        <Tile label="1B GST credits" value={formatAUD(g.credits)} note="Selling fees and postage only" />
        <Tile label="Net GST payable" value={formatAUD(g.net)} note="1A minus 1B, estimate" strong />
      </div>

      <div className="rounded-xl border border-border p-4 text-sm space-y-1">
        <p>
          <strong>Not included yet:</strong> GST credits on stock you bought, supplies and other costs (they aren&apos;t in the Sheet with dates), and
          postage that website buyers paid. So the real 1B is higher, and G1 and 1A are a little higher too.
        </p>
        <p className="text-muted">Quarter: {quarter.start} to {quarter.end}. Fees are the Sheet&apos;s Selling fees, or the eBay formula when blank.</p>
      </div>

      <a href={`/admin/gst/csv?q=${quarter.id}`} className={`${btn} inline-block`}>
        Download CSV for {quarter.label}
      </a>

      {g.lines.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full text-sm tabular-nums">
            <thead className="text-left text-muted">
              <tr>
                {["Sold", "SKU", "Item", "Where", "Sale", "GST", "Fees", "Postage"].map((h) => (
                  <th key={h} className="px-3 py-2 font-normal whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {g.lines.map((l) => (
                <tr key={l.sku} className="border-t border-border">
                  <td className="px-3 py-2 whitespace-nowrap">{l.date}</td>
                  <td className="px-3 py-2 font-mono text-xs">{l.sku}</td>
                  <td className="px-3 py-2 min-w-48">{l.item}</td>
                  <td className="px-3 py-2">{l.channel}</td>
                  <td className="px-3 py-2">{formatAUD(l.sale)}</td>
                  <td className="px-3 py-2">{formatAUD(l.gstOnSale)}</td>
                  <td className="px-3 py-2">{formatAUD(l.fees)}</td>
                  <td className="px-3 py-2">{formatAUD(l.postage)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
