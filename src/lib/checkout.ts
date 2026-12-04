import { requiredTier, type ShippingTier } from "@/lib/shipping";
import { gstIncluded } from "@/lib/money";

/**
 * Postage charged to the buyer per tier (rule D3: buyer pays). GST-inclusive AUD.
 * Defaults are placeholders: set SHIP_LETTER / SHIP_TRACKED / SHIP_SIGNATURE to your real
 * Australia Post costs.
 */
export function shippingPrices(env: Record<string, string | undefined> = process.env) {
  const n = (v: string | undefined, d: number) => (v && Number.isFinite(Number(v)) ? Number(v) : d);
  return {
    letter: n(env.SHIP_LETTER, 3.5),
    tracked: n(env.SHIP_TRACKED, 11),
    signature: n(env.SHIP_SIGNATURE, 16),
  } satisfies Record<ShippingTier["id"], number>;
}

/** Stripe's standard Australian card fee, used to record fees in the Sheet. Check your Stripe pricing page. */
export const STRIPE_FEE_RATE = 0.017;
export const STRIPE_FEE_FIXED = 0.3;

export type CartLine = { sku: string; name: string; price: number; image?: string };

export type PricedCart = {
  lines: CartLine[];
  subtotal: number;
  tier: ShippingTier;
  shipping: number;
  total: number;
  gst: number;
};

const cents = (n: number) => Math.round(n * 100) / 100;

/** One of each item (collectibles are one-offs). Postage tier follows the order value (rules D1, D2). */
export function priceCart(lines: CartLine[], prices = shippingPrices()): PricedCart {
  const unique = [...new Map(lines.map((l) => [l.sku, l])).values()];
  const subtotal = cents(unique.reduce((a, l) => a + l.price, 0));
  const tier = requiredTier(subtotal);
  const shipping = prices[tier.id];
  const total = cents(subtotal + shipping);
  return { lines: unique, subtotal, tier, shipping, total, gst: gstIncluded(total) };
}

/** Stripe fee for one line of a multi-item order: the fixed 30c is split across the items. */
export function stripeFeeShare(price: number, itemsInOrder: number): number {
  return cents(price * STRIPE_FEE_RATE + STRIPE_FEE_FIXED / Math.max(itemsInOrder, 1));
}
