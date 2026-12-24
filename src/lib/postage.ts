import { freeShippingOver, priceCart, shippingPrices } from "@/lib/checkout";
import { formatAUD } from "@/lib/money";

/**
 * Product-page postage line, worked out exactly as checkout would for this item on its own, so buyers see
 * the real cost before the cart: "Postage $11.00 (tracked parcel) on its own, free on orders over $199."
 */
export function postageLine(price: number, tracked = false, prices = shippingPrices(), freeOver = freeShippingOver()): string {
  const cart = priceCart([{ sku: "item", name: "", price, tracked }], prices, freeOver);
  if (cart.freeShipping) return "Free postage on this item.";
  const free = freeOver > 0 ? `, free on orders over $${freeOver}` : "";
  return `Postage ${formatAUD(cart.shipping)} (${cart.tier.label.toLowerCase()}) on its own${free}.`;
}
