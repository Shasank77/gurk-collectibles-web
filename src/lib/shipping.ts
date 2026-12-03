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

/** The minimum postage tier an order of this value must use. */
export function requiredTier(orderTotal: number): ShippingTier {
  return [...shippingTiers].reverse().find((t) => orderTotal >= t.minOrder) ?? shippingTiers[0];
}
