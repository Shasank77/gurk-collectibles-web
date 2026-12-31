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

/** Afterpay through Stripe (Australia): orders from $1 to $4,000, paid in 4 instalments. */
export const AFTERPAY_MIN = 1;
export const AFTERPAY_MAX = 4000;

/** The instalment shown on a product page, or null when the price is outside Afterpay's range. */
export function afterpayInstalment(price: number | null): number | null {
  if (price === null || price < AFTERPAY_MIN || price > AFTERPAY_MAX) return null;
  return Math.round((price / 4) * 100) / 100;
}

/**
 * Splits the order's real Stripe fee across its items in proportion to price, so the Sheet's profit
 * is right whatever the buyer paid with (card ~1.7%, Afterpay much more). Rounding goes to the last item.
 */
export function splitFee(fee: number, prices: number[]): number[] {
  const total = prices.reduce((a, b) => a + b, 0);
  if (!prices.length) return [];
  if (total <= 0) return prices.map((_, i) => (i === prices.length - 1 ? cents(fee) : 0));
  const shares = prices.map((p) => cents((fee * p) / total));
  const diff = cents(fee - shares.reduce((a, b) => a + b, 0));
  shares[shares.length - 1] = cents(shares[shares.length - 1] + diff);
  return shares;
}

/**
 * Free postage when the items come to at least this much (GST-inclusive AUD). One value for the
 * site's messages and checkout. Override with FREE_SHIPPING_OVER in Cloudflare; "0" turns it off.
 */
export function freeShippingOver(env: Record<string, string | undefined> = process.env): number {
  const v = env.FREE_SHIPPING_OVER?.trim();
  if (v === undefined || v === "") return 199;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : 199;
}

/** Most items in one order. The cart says so and keeps the rest for the next order. */
export const MAX_ITEMS = 20;

/** `was` is the normal price when a sale is on (price is then the sale price). `tracked`: never sent by letter. */
export type CartLine = { sku: string; name: string; price: number; was?: number; image?: string; tracked?: boolean };

export type PricedCart = {
  lines: CartLine[];
  subtotal: number;
  tier: ShippingTier;
  shipping: number;
  /** True when the order qualifies for free postage. */
  freeShipping: boolean;
  /** The free-postage threshold used (0 = off). */
  freeOver: number;
  total: number;
  gst: number;
};

const cents = (n: number) => Math.round(n * 100) / 100;

/** One of each item (collectibles are one-offs). Postage tier follows the order value (rules D1, D2). */
/** True when this item alone already gets free postage (same rule as the cart: at or over the threshold, "0" = off). */
export function postsFree(price: number | null, freeOver = freeShippingOver()): boolean {
  return price !== null && freeOver > 0 && price >= freeOver;
}

export function priceCart(lines: CartLine[], prices = shippingPrices(), freeOver = freeShippingOver()): PricedCart {
  const unique = [...new Map(lines.map((l) => [l.sku, l])).values()];
  const subtotal = cents(unique.reduce((a, l) => a + l.price, 0));
  const tier = requiredTier(subtotal, unique.some((l) => l.tracked));
  // Still sent with the tier's packing and tracking; the business pays the postage.
  const freeShipping = freeOver > 0 && subtotal >= freeOver;
  const shipping = freeShipping ? 0 : prices[tier.id];
  const total = cents(subtotal + shipping);
  return { lines: unique, subtotal, tier, shipping, freeShipping, freeOver, total, gst: gstIncluded(total) };
}

/** Stripe fee for one line of a multi-item order: the fixed 30c is split across the items. */
export function stripeFeeShare(price: number, itemsInOrder: number): number {
  return cents(price * STRIPE_FEE_RATE + STRIPE_FEE_FIXED / Math.max(itemsInOrder, 1));
}
