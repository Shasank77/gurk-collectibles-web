import type { Order, Sender } from "@/lib/orderLabels";
import { formatAUD } from "@/lib/money";
import { site } from "@/lib/site";

/**
 * One order's address label (100 × 150 mm) and packing slip, used by the single-order and print-all pages. The label
 * never shows prices or "high value" (nothing on the outside that invites theft). A gift's slip shows no prices.
 */
export function LabelSheets({
  o,
  a4,
  from,
  slip = true,
}: {
  o: Order;
  a4: boolean;
  from: Sender | null;
  slip?: boolean;
}) {
  const prices = !o.gift.isGift;
  return (
    <>
      <section
        className="sheet rounded-md border border-neutral-300"
        style={{ width: "92mm", minHeight: "138mm", padding: "5mm", breakAfter: a4 ? "auto" : "page" }}
      >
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

      {slip && (
        <section
          className="sheet rounded-md border border-neutral-300"
          style={{ width: a4 ? "100%" : "92mm", padding: "5mm", fontSize: "9pt", lineHeight: 1.35 }}
        >
          <p style={{ fontSize: "12pt", fontWeight: 700 }}>
            {site.name}: {prices ? "packing slip" : "gift receipt"}
          </p>
          <p>
            Order {o.ref} ·{" "}
            {new Date(o.created).toLocaleDateString("en-AU", { timeZone: "Australia/Sydney", dateStyle: "medium" })}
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
            <p
              style={{
                marginTop: "4mm",
                padding: "3mm",
                border: "1px solid #000",
                fontSize: "11pt",
                whiteSpace: "pre-wrap",
              }}
            >
              {o.gift.note}
            </p>
          )}
          <p style={{ marginTop: "3mm" }}>Send as: {o.tier.label}</p>
          {o.highValue && (
            <p style={{ marginTop: "1mm", fontWeight: 700 }}>☐ Packing video ☐ Void seal ☐ Signature + Extra Cover</p>
          )}
          <p style={{ marginTop: "1mm" }}>☐ Photo of packed parcel saved (Parcel proof/{o.ref})</p>
          <p style={{ marginTop: "4mm" }}>
            Thank you for your order! Questions: {site.url.replace(/^https?:\/\//, "")}/contact
          </p>
        </section>
      )}
    </>
  );
}

/** Print CSS: only the print area prints, at 4×6 label size or on A4. */
export function printCss(a4: boolean) {
  return `
    @page { size: ${a4 ? "A4" : "100mm 150mm"}; margin: ${a4 ? "12mm" : "4mm"}; }
    @media print {
      body * { visibility: hidden !important; }
      #print-area, #print-area * { visibility: visible !important; }
      #print-area { position: absolute; left: 0; top: 0; width: 100%; }
      .sheet { box-shadow: none !important; border: none !important; }
    }
    #print-area { color: #000; }
    .sheet { background: #fff; color: #000; font-family: Arial, Helvetica, sans-serif; }
  `;
}
