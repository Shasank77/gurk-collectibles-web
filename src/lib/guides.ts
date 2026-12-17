import type { CategorySlug } from "@/lib/catalogue";

/** Who writes the guides: shown as the byline and in the Article markup. */
export const guideAuthor = { name: "Shasank Ghimire", url: "/about" };

type GuideInfo = { slug: string; title: string; summary: string; published: string; updated: string; shop: CategorySlug | "we-buy" };

/**
 * Collector guides under /guides. The page bodies live in src/app/guides/<slug>/page.tsx.
 * published/updated are ISO dates (YYYY-MM-DD): change `updated` when a guide is edited.
 * shop is the category shown under the guide; "we-buy" shows the sell-your-cards link instead.
 */
export const guides = [
  {
    slug: "how-we-pack-and-ship-pokemon-cards",
    title: "How we pack and ship Pokémon cards in Australia",
    summary: "Sleeves, top loaders, tracking and signature: what each order gets, and when it leaves Grafton.",
    published: "2026-12-17",
    updated: "2026-12-17",
    shop: "sealed",
  },
  {
    slug: "japanese-vs-english-pokemon-cards",
    title: "Japanese vs English Pokémon cards: what Australian collectors should know",
    summary: "How Japanese and English sets line up, the different rarity names, and why many collectors buy both.",
    published: "2026-12-17",
    updated: "2026-12-17",
    shop: "japanese",
  },
  {
    slug: "how-to-sell-a-pokemon-card-collection-in-australia",
    title: "How to sell a Pokémon card collection in Australia",
    summary: "Work out what it's really worth, sort the hits from the bulk, and get it ready for a buyer.",
    published: "2026-12-17",
    updated: "2026-12-17",
    shop: "we-buy",
  },
  {
    slug: "pokemon-card-conditions-explained",
    title: "Pokémon card conditions explained: Mint, Lightly Played, Heavily Played and graded",
    summary: "What each condition on our listings means, what to look for in the photos, and how slab grades work.",
    published: "2026-12-17",
    updated: "2026-12-17",
    shop: "singles",
  },
] as const satisfies readonly GuideInfo[];

export type GuideSlug = (typeof guides)[number]["slug"];

export const guideBy = (slug: GuideSlug) => guides.find((g) => g.slug === slug)!;

/** "17 December 2026" for an ISO date, read as a calendar date (no time zone shift). */
export function guideDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
