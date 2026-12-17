import type { Metadata } from "next";
import Link from "next/link";
import { PrintButton } from "../[id]/PrintButton";
import { LabelSheets, printCss } from "../LabelSheets";
import { listOrders } from "@/lib/adminOrders";
import { parseSender } from "@/lib/orderLabels";
import { printQueue } from "@/lib/printQueue";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Print all labels" };

type Props = { searchParams: Promise<{ size?: string; slips?: string }> };

const btn = "rounded-full border border-border px-4 py-2 text-sm";

/**
 * Every unshipped order's label (and packing slip) in one print job, oldest order first so the parcels go out in the
 * order they came in. Orders the buyer asked to cancel, or that were refunded in full, are left out and named above.
 */
export default async function PrintAll({ searchParams }: Props) {
  const { size, slips } = await searchParams;
  const a4 = size === "a4";
  const slip = slips !== "0";
  const from = parseSender(process.env.SENDER_ADDRESS);

  let error = "";
  const orders = await listOrders().catch((e: Error) => {
    error = e.message;
    return [];
  });
  const { list, held } = printQueue(orders);

  const href = (s: { size?: string; slips?: string }) => {
    const q = new URLSearchParams({
      ...(a4 && { size: "a4" }),
      ...(!slip && { slips: "0" }),
      ...s,
    });
    for (const [k, v] of [...q]) if (!v) q.delete(k);
    const qs = q.toString();
    return `/admin/orders/print/all${qs ? `?${qs}` : ""}`;
  };

  return (
    <div className="space-y-4">
      <style
        dangerouslySetInnerHTML={{
          __html: printCss(a4) + " .order { break-after: page; } .order:last-child { break-after: auto; }",
        }}
      />
      <div className="flex flex-wrap items-center gap-3">
        {list.length > 0 && <PrintButton />}
        <Link prefetch={false} href={href({ size: a4 ? "" : "a4" })} className={btn}>
          {a4 ? "Use 4×6 label size" : "Use A4 paper instead"}
        </Link>
        <Link prefetch={false} href={href({ slips: slip ? "0" : "" })} className={btn}>
          {slip ? "Labels only" : "Add packing slips"}
        </Link>
        <Link prefetch={false} href="/admin/orders" className="text-sm text-muted underline">
          Back to orders
        </Link>
      </div>
      <p className="text-sm text-muted">
        {list.length} order{list.length === 1 ? "" : "s"} to post, oldest first
        {slip ? ", each with its packing slip" : ""}. Mark each one shipped on the Orders page once it&apos;s posted.
      </p>
      {held.length > 0 && (
        <p className="rounded-lg border border-brand p-3 text-sm">
          Left out (cancel asked or refunded): {held.map((o) => o.ref).join(", ")}
        </p>
      )}
      {error && <p className="rounded-lg border border-brand p-3 text-sm">Couldn&apos;t load orders: {error}</p>}
      {!list.length && !error && <p className="text-muted text-sm">Nothing to ship. 🎉</p>}
      <div id="print-area" className="space-y-6">
        {list.map((o) => (
          <div key={o.id} className={`order ${a4 ? "space-y-6" : ""}`}>
            <LabelSheets o={o} a4={a4} from={from} slip={slip} />
          </div>
        ))}
      </div>
    </div>
  );
}
