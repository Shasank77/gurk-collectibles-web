import { Icon } from "@/components/Icon";

/** Shown on the cart and order confirmation for $100+ orders (they always ship signature + Extra Cover). */
export function HighValueBadge() {
  return (
    <p className="rounded-xl border border-emerald-400/50 bg-emerald-400/10 px-4 py-3 text-sm">
      <Icon name="shield" size={18} className="inline -mt-0.5 mr-1.5 text-emerald-300" />
      <strong>High-Value Order Protection Included:</strong> Automatically ships via Australia Post Tracked Parcel with Signature
      on Delivery &amp; Transit Cover.
    </p>
  );
}
