import type { Metadata } from "next";
import Link from "next/link";
import { ClearCart } from "@/components/cart";
import { formatAUD, gstIncluded } from "@/lib/money";
import { site } from "@/lib/site";
import { stripe } from "@/lib/stripe";
import { HighValueBadge } from "@/components/HighValueBadge";
import { isHighValue } from "@/lib/shipping";
import { ShareShop } from "@/components/ShareShop";
import { deliveryEstimate } from "@/lib/delivery";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Thank you", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ session_id?: string }> };

type Session = {
  id: string;
  created: number;
  payment_status: string;
  amount_total: number;
  customer_details?: { name?: string; email?: string };
  collected_information?: { shipping_details?: { name?: string; address?: Record<string, string | null> } };
  shipping_details?: { name?: string; address?: Record<string, string | null> };
  shipping_cost?: { amount_total: number };
  line_items?: { data: { description: string; amount_total: number; amount_subtotal?: number }[] };
  metadata?: { skus?: string };
  total_details?: { amount_discount?: number };
};

export default async function Success({ searchParams }: Props) {
  const { session_id } = await searchParams;
  let s: Session | null = null;
  if (session_id && /^cs_(test|live)_[A-Za-z0-9]+$/.test(session_id)) {
    s = await stripe<Session>("GET", `checkout/sessions/${session_id}`, { expand: ["line_items"] }).catch(() => null);
  }
  if (!s || s.payment_status !== "paid") {
    return (
      <div className="space-y-2">
        <h1 className="text-3xl font-bold">Thanks!</h1>
        <p className="text-muted">We couldn&apos;t load your order details here, but Stripe has emailed your receipt. Questions? <a href="/contact" className="underline">Contact us</a>.</p>
      </div>
    );
  }

  const total = s.amount_total / 100;
  const highValue = isHighValue((s.line_items?.data ?? []).reduce((a, l) => a + (l.amount_subtotal ?? l.amount_total), 0) / 100);
  const ship = s.collected_information?.shipping_details ?? s.shipping_details;
  const addr = ship?.address ?? {};
  // Same estimate the product page and cart showed, counted from when the order was paid.
  const { arrives } = deliveryEstimate(new Date(s.created * 1000));
  const date = new Date(s.created * 1000).toLocaleDateString("en-AU", { timeZone: "Australia/Sydney", day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="space-y-6 max-w-2xl">
      <ClearCart skus={(s.metadata?.skus ?? "").split(",")} />
      <div>
        <h1 className="text-3xl font-bold">Thanks{s.customer_details?.name ? `, ${s.customer_details.name.split(" ")[0]}` : ""}!</h1>
        <p className="text-muted">Your order is paid. We&apos;ll post it from Grafton within 2 business days and email tracking where the postage tier has it.</p>
        <p className="mt-1">
          Expected to arrive around <strong>{arrives}</strong>.
        </p>
        <p className="text-sm text-muted mt-1">
          Track it any time in <a href="/account" className="underline">My account</a>: sign in with {s.customer_details?.email ? <strong>{s.customer_details.email}</strong> : "your checkout email"}, no password needed.
        </p>
      </div>

      {highValue && (
        <div className="space-y-2">
          <HighValueBadge />
          {site.packingVideoNote && (
            <p className="text-sm text-muted">To protect both buyer and seller, all orders over $100 are packed on video with tamper-evident seals.</p>
          )}
        </div>
      )}

      <section className="rounded-2xl glass p-5 space-y-4 print:border-0">
        <div className="flex flex-wrap justify-between gap-2">
          <div>
            <h2 className="text-xl font-semibold">Tax invoice</h2>
            <p className="text-sm text-muted">Order {s.id.slice(-10).toUpperCase()} · {date}</p>
          </div>
          <div className="text-sm text-right">
            <p className="font-medium">{site.name}</p>
            <p>{site.location}, Australia</p>
            {site.abn && <p>ABN {site.abn}</p>}
          </div>
        </div>
        {ship && (
          <p className="text-sm">
            <span className="text-muted">Ship to: </span>
            {[ship.name, addr.line1, addr.line2, addr.city, addr.state, addr.postal_code].filter(Boolean).join(", ")}
          </p>
        )}
        <table className="w-full text-sm tabular-nums">
          <tbody>
            {s.line_items?.data.map((l, i) => (
              <tr key={i} className="border-t border-border">
                <td className="py-2">{l.description}</td>
                <td className="py-2 text-right">{formatAUD((l.amount_subtotal ?? l.amount_total) / 100)}</td>
              </tr>
            ))}
            {!!s.total_details?.amount_discount && (
              <tr className="border-t border-border">
                <td className="py-2">Discount (promo code)</td>
                <td className="py-2 text-right">−{formatAUD(s.total_details.amount_discount / 100)}</td>
              </tr>
            )}
            {s.shipping_cost && (
              <tr className="border-t border-border">
                <td className="py-2">Postage</td>
                <td className="py-2 text-right">{formatAUD(s.shipping_cost.amount_total / 100)}</td>
              </tr>
            )}
            <tr className="border-t border-border font-semibold">
              <td className="py-2">Total paid</td>
              <td className="py-2 text-right">{formatAUD(total)}</td>
            </tr>
            <tr>
              <td className="text-muted">Total price includes GST of</td>
              <td className="text-right text-muted">{formatAUD(gstIncluded(total))}</td>
            </tr>
          </tbody>
        </table>
        <p className="text-xs text-muted">Keep this page or print it for your records. Stripe has also emailed your payment receipt.</p>
      </section>

      <section className="rounded-2xl glass p-5 space-y-3 print:hidden" aria-labelledby="whats-next">
        <h2 id="whats-next" className="text-lg font-semibold">While you wait</h2>
        <p className="text-sm text-muted">
          New cards and sealed product go up on Instagram first. Follow along, and tag us when your order arrives.
        </p>
        <div className="flex flex-wrap items-start gap-3">
          <a
            href={`https://instagram.com/${site.instagram}`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full bg-brand text-brand-ink px-5 py-2.5 text-sm font-medium"
          >
            Follow @{site.instagram}
          </a>
          <ShareShop url={site.url} />
          <Link href="/shop" className="px-2 py-2.5 text-sm underline">Keep browsing</Link>
        </div>
      </section>
    </div>
  );
}
