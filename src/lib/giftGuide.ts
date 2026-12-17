import { categoryOf, sellsOnSite, type Product } from "@/lib/catalogue";

export type GiftSection = { id: string; title: string; blurb: string; items: Product[]; more: string };

/** "christmas" from 1 November to 25 December (Sydney time), "year-round" (birthdays and the rest) otherwise. */
export type GiftSeason = "christmas" | "year-round";

export function giftSeason(now: Date = new Date()): GiftSeason {
  const parts = new Intl.DateTimeFormat("en-AU", { timeZone: "Australia/Sydney", month: "numeric", day: "numeric" }).formatToParts(now);
  const month = Number(parts.find((x) => x.type === "month")?.value);
  const day = Number(parts.find((x) => x.type === "day")?.value);
  return month === 11 || (month === 12 && day <= 25) ? "christmas" : "year-round";
}

/** Page wording for the gift guide and the home page's gift row. */
export function giftCopy(season: GiftSeason) {
  return season === "christmas"
    ? {
        title: "Pokémon Christmas gift guide",
        description:
          "Pokémon card gift ideas for Christmas in Australia: stocking fillers under $20, gifts under $50, sealed boxes to open and graded slabs. Shipped from Grafton NSW.",
        heading: "Pokémon Christmas gift guide",
        lead: "Not sure what to get the Pokémon fan in your life?",
        homeHeading: "🎄 Christmas gift ideas",
      }
    : {
        title: "Pokémon gift guide: birthday gift ideas",
        description:
          "Pokémon card gift ideas for birthdays and any time in Australia: small gifts under $20, gifts under $50, sealed boxes to open and graded slabs. Shipped from Grafton NSW.",
        heading: "Pokémon gift guide",
        lead: "Looking for a birthday present or a treat for a Pokémon fan?",
        homeHeading: "🎁 Gift ideas",
      };
}

const PER_SECTION = 8;
const buyable = (p: Product) => p.price !== null && p.price > 0 && sellsOnSite(p);
/** Photos first (they sell better), then the dearest within the band. */
const pick = (list: Product[]) =>
  [...list].sort((a, b) => Number(b.images.length > 0) - Number(a.images.length > 0) || (b.price ?? 0) - (a.price ?? 0)).slice(0, PER_SECTION);

/** Gift guide sections from the live catalogue. Empty sections are left out. */
export function giftSections(products: Product[], season: GiftSeason = "christmas"): GiftSection[] {
  const xmas = season === "christmas";
  const ok = products.filter(buyable);
  const pokemon = ok.filter((p) => categoryOf(p) !== "coins");
  const price = (p: Product) => p.price!;
  const sections: GiftSection[] = [
    {
      id: "stocking-fillers",
      title: xmas ? "Stocking fillers under $20" : "Small gifts under $20",
      blurb: xmas ? "Single cards and packs that fit in a stocking." : "Single cards and packs for a party bag or tucked in a birthday card.",
      items: pick(pokemon.filter((p) => price(p) < 20)),
      more: "/shop?max=20",
    },
    {
      id: "under-50",
      title: "Gifts under $50",
      blurb: "Illustration rares and small sealed product for the collector who opens everything.",
      items: pick(pokemon.filter((p) => price(p) >= 20 && price(p) < 50)),
      more: "/shop?min=20&max=50",
    },
    {
      id: "sealed",
      title: xmas ? "Something to open on Christmas morning" : "Something to open on the day",
      blurb: "Elite Trainer Boxes, collections and booster bundles, factory sealed.",
      items: pick(ok.filter((p) => categoryOf(p) === "sealed" && price(p) < 300)),
      more: "/shop/sealed",
    },
    {
      id: "graded",
      title: "For the serious collector",
      blurb: "Graded slabs and big sealed boxes, sent tracked, signed for and insured.",
      items: pick(ok.filter((p) => categoryOf(p) === "graded" || (categoryOf(p) === "sealed" && price(p) >= 300))),
      more: "/shop/graded",
    },
  ];
  return sections.filter((s) => s.items.length > 0);
}
