/** Shown on the cart and order confirmation for $100+ orders (they always ship signature + Extra Cover). */
export function HighValueBadge() {
  return (
    <p className="rounded-xl border border-emerald-400/50 bg-emerald-400/10 px-4 py-3 text-sm">
      <strong>🛡️ High-Value Order Protection Included:</strong> Automatically ships via Australia Post Tracked Parcel with Signature
      on Delivery &amp; Transit Cover.
    </p>
  );
}
