import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "./PrintButton";
import { getOrder } from "@/lib/adminOrders";
import { parseSender } from "@/lib/orderLabels";
import { formatAUD } from "@/lib/money";
import { site } from "@/lib/site";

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
  const page = a4 ? "A4" : "100mm 150mm";
  // A gift's slip goes in the box to the recipient: no prices.
  const prices = !o.gift.isGift;
  const css = `
    @page { size: ${page}; margin: ${a4 ? "12mm" : "4mm"}; }
    @media print {
      body * { visibility: hidden !important; }
      #print-area, #print-area * { visibility: visible !important; }
      #print-area { position: absolute; left: 0; top: 0; width: 100%; }
      .sheet { box-shadow: none !important; border: none !important; }
    }
    #print-area { color: #000; }
    .sheet { background: #fff; color: #000; font-family: Arial, Helvetica, sans-serif; }
  `;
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
        <section className="sheet rounded-md border border-neutral-300" style={{ width: "92mm", minHeight: "138mm", padding: "5mm", breakAfter: a4 ? "auto" : "page" }}>
          <p style={{ fontSize: "10pt", fontWeight: 700, letterSpacing: "0.08em" }}>DELIVER TO</p>
          <div style={{ fontSize: "17pt", lineHeight: 1.25, marginTop: "2mm", fontWeight: 700 }}>
            <p>{o.name}</p>
            <p>{o.address.line1}</p>
            {o.address.line2 && <p>{o.address.line2}</p>}
            <p>
              {o.address.suburb.toUpperCase()} {o.address.state} {o.address.postcode}
            </p>
          </div>
          {o.phone && <p style={{ fontSize: "10pt", marginTop: "2mm" }}>Ph {o.phone}</p>}
          <div style={{ borderTop: "1px dashed #000", margin: "8mm 0 3mm" }} />
          <p style={{ fontSize: "8pt", fontWeight: 700, letterSpacing: "0.08em" }}>FROM</p>
          {from ? (
            <div style={{ fontSize: "9pt", lineHeight: 1.3 }}>
              <p>{from.name}</p>
              <p>{from.line1}</p>
              <p>
                {from.suburb.toUpperCase()} {from.state} {from.postcode}
              </p>
            </div>
          ) : (
            <p style={{ fontSize: "9pt" }}>{site.name}</p>
          )}
          <p style={{ fontSize: "9pt", marginTop: "4mm", fontFamily: "monospace" }}>Ref {o.ref}</p>
        </section>

        <section className="sheet rounded-md border border-neutral-300" style={{ width: a4 ? "100%" : "92mm", padding: "5mm", fontSize: "9pt", lineHeight: 1.35 }}>
          <p style={{ fontSize: "12pt", fontWeight: 700 }}>{site.name}: {prices ? "packing slip" : "gift receipt"}</p>
          <p>
            Order {o.ref} · {new Date(o.created).toLocaleDateString("en-AU", { timeZone: "Australia/Sydney", dateStyle: "medium" })}
          </p>
          <p>For: {o.name}</p>
          <table style={{ width: "100%", marginTop: "3mm", borderCollapse: "collapse" }}>
            <tbody>
              {o.items.map((l, i) => (
                <tr key={i} style={{ borderBottom: "1px solid #ccc" }}>
                  <td style={{ padding: "1mm 0", width: "4mm" }}>☐</td>
                  <td style={{ padding: "1mm 1mm", fontFamily: "monospace" }}>{l.sku}</td>
                  <td style={{ padding: "1mm 0" }}>{l.name}</td>
                  {prices && <td style={{ padding: "1mm 0", textAlign: "right" }}>{formatAUD(l.price)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
          {prices && (
            <p style={{ marginTop: "2mm", textAlign: "right" }}>
              Postage {formatAUD(o.shippingPaid)} · Total paid {formatAUD(o.total)} (incl. GST)
            </p>
          )}
          {o.gift.note && (
            <p style={{ marginTop: "4mm", padding: "3mm", border: "1px solid #000", fontSize: "11pt", whiteSpace: "pre-wrap" }}>{o.gift.note}</p>
          )}
          <p style={{ marginTop: "3mm" }}>Send as: {o.tier.label}</p>
          {o.highValue && <p style={{ marginTop: "1mm", fontWeight: 700 }}>☐ Packing video ☐ Void seal ☐ Signature + Extra Cover</p>}
          <p style={{ marginTop: "1mm" }}>☐ Photo of packed parcel saved (Parcel proof/{o.ref})</p>
          <p style={{ marginTop: "4mm" }}>Thank you for your order! Questions: {site.url.replace(/^https?:\/\//, "")}/contact</p>
        </section>
      </div>
    </div>
  );
}
