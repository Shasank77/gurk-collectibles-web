/** Business details shown across the site. Fill ABN before launch. */
export const site = {
  name: "Gurk Collectibles",
  tagline: "Pokémon cards and sealed product, packed with care in regional NSW.",
  location: "Grafton, NSW",
  abn: process.env.NEXT_PUBLIC_ABN ?? "",
  ebayUrl: "https://www.ebay.com.au/str/gurkcollectibles",
  instagram: "gurkcollectibles",
  ebayFeedback: "100% positive feedback",
  ebayOrders: "259+",
  /** Site stays unindexed and password-protected until this is "true". */
  live: process.env.SITE_LIVE === "true",
};
