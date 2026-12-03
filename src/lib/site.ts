/** Business details shown across the site. */
export const site = {
  name: "Gurk Collectibles",
  tagline: "Pokémon cards and sealed product, packed with care in regional NSW.",
  location: "Grafton, NSW",
  /** Public base URL, no trailing slash. Set SITE_URL to the domain once it's connected. */
  url: (process.env.SITE_URL ?? "https://gurk-collectibles-web.ghimiresha.workers.dev").replace(/\/$/, ""),
  abn: process.env.NEXT_PUBLIC_ABN ?? "",
  ebayUrl: "https://www.ebay.com.au/str/gurkcollectibles",
  instagram: "gurkcollectibles",
  ebayFeedback: "100% positive feedback",
  ebayOrders: "259+",
  /** When "true", search engines may index the site and the preview password is off. */
  live: process.env.SITE_LIVE === "true",
  /** Checkout stays off until Phase 3; buy buttons go to eBay. */
  checkoutOpen: false,
};
