/**
 * Postage tiers from the rulebook (rules D1, D2). Buyer pays postage (D3).
 * Prices are placeholders until checked against Australia Post rates before launch.
 */
export type ShippingTier = {
  id: "letter" | "tracked" | "signature";
  label: string;
  description: string;
  minOrder: number;
};

export const shippingTiers: ShippingTier[] = [
  { id: "letter", label: "Letter", description: "Penny sleeve and top loader, untracked", minOrder: 0 },
  { id: "tracked", label: "Tracked parcel", description: "Tracked Australia Post parcel", minOrder: 20 },
  { id: "signature", label: "Tracked, signature and insured", description: "Signature on delivery and insurance", minOrder: 100 },
];

/**
 * The minimum postage tier an order of this value must use. `tracked`: the order has sealed product, which never goes
 * by untracked letter whatever its price (as promised on /shipping).
 */
export function requiredTier(orderTotal: number, tracked = false): ShippingTier {
  const tier = [...shippingTiers].reverse().find((t) => orderTotal >= t.minOrder) ?? shippingTiers[0];
  return tracked && tier.id === "letter" ? shippingTiers.find((t) => t.id === "tracked")! : tier;
}

/** Sealed product (boxes, tins, blisters) is always sent tracked. */
export const alwaysTracked = (p: { type: string }) => /sealed/i.test(p.type);

/** Orders with items worth this much or more (AUD) get 3D Secure, signature + Extra Cover, and a packing checklist. */
export const HIGH_VALUE_MIN = 100;

export const isHighValue = (itemsTotal: number) => itemsTotal >= HIGH_VALUE_MIN;

/** What the owner must do before posting a high-value order (written to the Sheet's Notes). */
export const HIGH_VALUE_SHIP = "Tracked + Signature + Extra Cover";
export const HIGH_VALUE_CHECK = "HIGH VALUE ($100+): Record Packing Video + Void Seal + AusPost Signature";
export const HIGH_VALUE_MARK = "HIGH VALUE ($100+)";

/** Note appended to each sold row of a website order. */
export function orderNote(sessionId: string, highValue: boolean): string {
  return highValue ? `Website order ${sessionId} · ⚠ ${HIGH_VALUE_CHECK} · Ship: ${HIGH_VALUE_SHIP}` : `Website order ${sessionId}`;
}

type SoldRow = { sku: string; item: string; status: string; soldDate: string | null; soldPrice?: number | null; notes: string };

/** Recent website sales flagged high value, newest first: the admin dashboard's "pack on video" list. */
export function highValueToPack<R extends SoldRow>(rows: R[], today: Date, days = 14): R[] {
  const since = new Date(today.getTime() - days * 86_400_000).toISOString().slice(0, 10);
  return rows
    .filter((r) => r.status.toLowerCase() === "sold" && r.notes.includes(HIGH_VALUE_MARK) && (r.soldDate ?? "") >= since)
    .sort((a, b) => (b.soldDate ?? "").localeCompare(a.soldDate ?? ""));
}
