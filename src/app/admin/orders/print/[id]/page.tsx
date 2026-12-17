import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "./PrintButton";
import { getOrder } from "@/lib/adminOrders";
import { parseSender } from "@/lib/orderLabels";
import { LabelSheets, printCss } from "../LabelSheets";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Print label" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ size?: string }> };

/**
 * Address label (100 × 150 mm, the common 4×6 thermal label) and a packing slip on the next page. ?size=a4 prints both
 * on one A4 sheet instead. The label never shows prices or "high value" (nothing on the outside that invites theft).
 */
export default async function PrintLabel({ params, searchParams }: Props) {
  const [{ id }, { size }] = await Promise.all([params, searchParams]);
  const o = await getOrder(id);
  if (!o) notFound();
  const a4 = size === "a4";
  const from = parseSender(process.env.SENDER_ADDRESS);
  const css = printCss(a4);
  return (
    <div className="space-y-4">
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <div className="flex flex-wrap items-center gap-3">
        <PrintButton />
        <Link prefetch={false} href={`/admin/orders/print/${o.id}${a4 ? "" : "?size=a4"}`} className="rounded-full border border-border px-4 py-2 text-sm">
          {a4 ? "Use 4×6 label size" : "Use A4 paper instead"}
        </Link>
        <Link prefetch={false} href="/admin/orders" className="text-sm text-muted underline">
          Back to orders
        </Link>
      </div>
      <div id="print-area" className={a4 ? "space-y-6" : ""}>
        <LabelSheets o={o} a4={a4} from={from} />
      </div>
    </div>
  );
}
