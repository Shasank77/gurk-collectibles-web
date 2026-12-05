import type { Metadata } from "next";
import Link from "next/link";
import { PolicyPage } from "@/components/PolicyPage";
import { freeShippingOver } from "@/lib/checkout";

export const metadata: Metadata = {
  title: "Shipping & Dispatch Policy",
  description: "Dispatch within 2 business days from Grafton NSW, Australia Post tracked and insured shipping, free local pickup.",
  alternates: { canonical: "/shipping" },
};

export default function Shipping() {
  const freeOver = freeShippingOver();
  return (
    <PolicyPage title="Shipping & Dispatch Policy">
      <h2>Dispatch Timeframe</h2>
      <p>
        All orders are dispatched within 2 business days of cleared payment from Grafton, NSW, Australia (excluding NSW public
        holidays and weekends).
      </p>

      <h2>Shipping Coverage</h2>
      <p>We currently ship Australia-wide only via Australia Post. International shipping is not available through our website checkout.</p>

      <h2>Shipping Tiers &amp; Packaging</h2>
      <p>
        To protect your cards, sealed products, and collectibles in transit, shipping rates and methods are structured by order value
        and item type:
      </p>
      <ul>
        <li>
          <strong>Single Cards Under $20 AUD:</strong> Sent via Australia Post domestic letter (untracked), protected in a penny
          sleeve, rigid top loader, and team bag inside a reinforced mailer.
        </li>
        <li>
          <strong>Orders $20 – $100 AUD (and Sealed Products):</strong> Sent via Australia Post Tracked Parcel. Tracking numbers are
          emailed once your parcel is lodged.
        </li>
        <li>
          <strong>Orders Over $100 AUD:</strong> Automatically sent via Australia Post Tracked Parcel with Signature on Delivery and
          Extra Cover (transit insurance) included at no additional cost above the standard shipping rate.
        </li>
        <li>
          <strong>Curated Bundles &amp; Binders:</strong> Shipped via flat-rate tracked satchel or parcel with protective padding.
        </li>
        {freeOver > 0 && (
          <li>
            <strong>Free shipping on orders over ${freeOver}:</strong> sent with the same tracking and protection as above.
          </li>
        )}
      </ul>

      <h2>Free Local Pickup (Grafton, NSW)</h2>
      <p>
        Free local pickup is available in Grafton, NSW (2460) by appointment. <Link prefetch={false} href="/contact">Contact us</Link> before
        ordering to arrange it and a convenient pickup time.
      </p>

      <h2>Delivery Timeframes &amp; Transit Delays</h2>
      <p>
        Once lodged with Australia Post, delivery timeframes depend on your destination (typically 2–6 business days for metro
        NSW/QLD/VIC and 5–10 business days for regional/WA/NT). While we pack every order securely and lodge on time, Australia Post
        transit delays outside our control do not constitute grounds for a refund while a parcel is actively in transit.
      </p>
      <p>If Australia Post loses your parcel, we will refund or replace your order.</p>
    </PolicyPage>
  );
}
