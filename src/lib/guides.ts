/** Collector guides under /guides. The page bodies live in src/app/guides/<slug>/page.tsx. */
export const guides = [
  {
    slug: "how-we-pack-and-ship-pokemon-cards",
    title: "How we pack and ship Pokémon cards in Australia",
    summary: "Sleeves, top loaders, tracking and signature: what each order gets, and when it leaves Grafton.",
  },
  {
    slug: "japanese-vs-english-pokemon-cards",
    title: "Japanese vs English Pokémon cards: what Australian collectors should know",
    summary: "How Japanese and English sets line up, the different rarity names, and why many collectors buy both.",
  },
  {
    slug: "how-to-sell-a-pokemon-card-collection-in-australia",
    title: "How to sell a Pokémon card collection in Australia",
    summary: "Work out what it's really worth, sort the hits from the bulk, and get it ready for a buyer.",
  },
  {
    slug: "pokemon-card-conditions-explained",
    title: "Pokémon card conditions explained: Mint, Lightly Played, Heavily Played and graded",
    summary: "What each condition on our listings means, what to look for in the photos, and how slab grades work.",
  },
] as const;

export type GuideSlug = (typeof guides)[number]["slug"];

export const guideBy = (slug: GuideSlug) => guides.find((g) => g.slug === slug)!;
