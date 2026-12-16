/** Business details shown across the site. */
export const site = {
  name: "Gurk Collectibles",
  tagline: "Pokémon cards and sealed product, packed with care in regional NSW.",
  location: "Grafton, NSW",
  /** Public base URL, no trailing slash. Set SITE_URL to the domain once it's connected. */
  url: (process.env.SITE_URL ?? "https://gurk-collectibles-web.ghimiresha.workers.dev").replace(/\/$/, ""),
  /** Read per request from the ABN variable in Cloudflare (NEXT_PUBLIC_ABN only works if set at build time). */
  get abn() {
    const env = process.env as Record<string, string | undefined>;
    return (env["ABN"] || env["NEXT_PUBLIC_ABN"] || "").trim();
  },
  /**
   * Support email for the policy pages. Read per request (SUPPORT_EMAIL, or NEXT_PUBLIC_SUPPORT_EMAIL) so it
   * can be set in Cloudflare without a code change. Empty when not set.
   */
  get supportEmail() {
    const env = process.env as Record<string, string | undefined>;
    return (env["SUPPORT_EMAIL"] || env["NEXT_PUBLIC_SUPPORT_EMAIL"] || "").trim();
  },
  ebayUrl: "https://www.ebay.com.au/str/gurkcollectibles",
  instagram: "gurkcollectibles",
  ebayFeedback: "100% positive feedback",
  ebayOrders: "259+",
  /** When "true", search engines may index the site and the preview password is off. */
  live: process.env.SITE_LIVE === "true",
  /**
   * On-site checkout: needs CHECKOUT_OPEN="true" and a Stripe key, and on the public site (SITE_LIVE="true") a live key.
   * Otherwise buy buttons go to eBay.
   */
  /** Read on every request (a getter), so flipping CHECKOUT_OPEN in Cloudflare works without a rebuild. */
  /** AFTERPAY="true" once Afterpay is switched on in Stripe: shows "4 payments of $X" on product pages. */
  get afterpay() {
    return process.env.AFTERPAY?.trim() === "true";
  },
  /** Promo code box on Stripe Checkout (codes are made in the Stripe Dashboard). PROMO_CODES="false" hides it. */
  get promoCodes() {
    return process.env.PROMO_CODES?.trim() !== "false";
  },
  /** PACKING_VIDEO_NOTE="true" once every $100+ order is packed on video with tamper seals: shows that promise to buyers. */
  get packingVideoNote() {
    return process.env.PACKING_VIDEO_NOTE?.trim() === "true";
  },
  get checkoutOpen() {
    if (process.env.CHECKOUT_OPEN?.trim() !== "true") return false;
    const mode = stripeKeyMode();
    if (!mode) return false;
    // On the public site a test key gives shoppers a checkout that takes no real money but still reserves real
    // stock, so buying stays on eBay until a live key is set. CHECKOUT_TEST_ON_LIVE="true" allows a short owner test.
    if (process.env.SITE_LIVE === "true" && mode === "test") return process.env.CHECKOUT_TEST_ON_LIVE?.trim() === "true";
    return true;
  },
};

/**
 * Which Stripe mode STRIPE_SECRET_KEY is for, from its prefix only: "live" for sk_live_/rk_live_ keys, "test" for any
 * other key (sk_test_, rk_test_, or a typo), "" when unset. Lives here, not in lib/stripe, so it has no server-only import.
 */
export function stripeKeyMode(key = process.env.STRIPE_SECRET_KEY): "live" | "test" | "" {
  const k = (key ?? "").trim();
  if (!k) return "";
  return /^(sk|rk)_live_/.test(k) ? "live" : "test";
}
