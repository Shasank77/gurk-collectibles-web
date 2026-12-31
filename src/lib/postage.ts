import { freeShippingOver, priceCart, shippingPrices } from "@/lib/checkout";
import { formatAUD } from "@/lib/money";

/**
 * Product-page postage line, worked out exactly as checkout would for this item on its own, so buyers see
 * the real cost before the cart: "Postage $11.00 (tracked parcel) on its own. One postage charge per order, free over $199."
 * Checkout charges postage once for the whole order (priceCart), so saying so nudges buyers to add more.
 */
export function postageLine(price: number, tracked = false, prices = shippingPrices(), freeOver = freeShippingOver()): string {
  const cart = priceCart([{ sku: "item", name: "", price, tracked }], prices, freeOver);
  if (cart.freeShipping) return "Free postage on this item.";
  const free = freeOver > 0 ? `, free over $${freeOver}` : "";
  return `Postage ${formatAUD(cart.shipping)} (${cart.tier.label.toLowerCase()}) on its own. One postage charge per order${free}.`;
}
