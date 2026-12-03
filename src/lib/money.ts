const aud = new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD" });

/** Formats a dollar amount as AUD, e.g. 1234.5 -> "$1,234.50". */
export function formatAUD(amount: number): string {
  return aud.format(amount);
}

/** GST included in a GST-inclusive price (1/11 in Australia), rounded to cents. */
export function gstIncluded(priceIncGst: number): number {
  return Math.round((priceIncGst / 11) * 100) / 100;
}
