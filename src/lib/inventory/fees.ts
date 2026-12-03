/** Money maths from the rulebook (P1–P3). Prices include GST. */

export const EBAY_FEE_RATE = 0.134; // Pro Starter, collectables (P1)
export const EBAY_FEE_PER_ORDER = 0.3;

const cents = (n: number) => Math.round(n * 100) / 100;

/** eBay selling fee on a sale (same formula as the Sheet's column M). */
export function ebayFee(price: number): number {
  return cents(price * EBAY_FEE_RATE + EBAY_FEE_PER_ORDER);
}

/** GST included in a GST-inclusive amount (P2). */
export function gstIn(amount: number): number {
  return cents(amount / 11);
}

/**
 * Profit after GST, matching the Sheet's column O: (sold - fees - postage) / 1.1 - cost.
 * Fees and postage include GST, so dividing by 1.1 also claims their GST credit back.
 */
export function profitAfterGst(soldPrice: number, fees: number, postage: number, cost: number): number {
  return cents((soldPrice - fees - postage) / 1.1 - cost);
}

/** Roughly what lands in the bank from an eBay sale before postage and cost (P3: about $78.50 per $100). */
export function ebayTakeHome(price: number): number {
  const fee = ebayFee(price);
  return cents(price - fee - gstIn(price) + gstIn(fee));
}
