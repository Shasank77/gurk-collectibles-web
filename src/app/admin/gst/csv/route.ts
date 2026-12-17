import { gstCsv, gstForQuarter, quarterOf } from "@/lib/inventory/gst";
import { loadInventory } from "@/lib/inventory/source";
import { sydneyDay } from "@/lib/sales";

export const dynamic = "force-dynamic";

/** GST lines and totals for one BAS quarter as CSV (?q=yyyy-mm, the quarter's first month). /admin is password protected. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q") ?? "";
  const quarter = quarterOf(/^\d{4}-(01|04|07|10)$/.test(q) ? `${q}-01` : sydneyDay());
  const { rows } = await loadInventory();
  return new Response(gstCsv(gstForQuarter(rows, quarter)), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="gst-${quarter.id}.csv"`,
      "cache-control": "no-store",
    },
  });
}
