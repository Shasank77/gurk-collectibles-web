import { categoryOf, type Product } from "@/lib/catalogue";

const TAGS: Record<ReturnType<typeof categoryOf>, string[]> = {
  singles: ["#pokemon", "#pokemontcg", "#pokemoncards", "#pokemoncommunity"],
  graded: ["#pokemon", "#pokemontcg", "#gradedcards", "#psa"],
  sealed: ["#pokemon", "#pokemontcg", "#sealedpokemon", "#pokemonsealed"],
  japanese: ["#pokemon", "#pokemontcg", "#pokemonjapan", "#japanesepokemon"],
  coins: ["#coins", "#australiancoins", "#coincollecting", "#numismatics"],
  lots: ["#pokemon", "#pokemontcg", "#pokemoncards", "#cardlot"],
};

const money = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;

/**
 * Copy-ready Instagram caption for one item: name, set and condition, price, where to buy and hashtags.
 * Instagram doesn't link captions, so it says "link in bio" and gives the item's code to search for.
 */
export function igCaption(p: Product, url: string, freeOver: number): string {
  const title = [p.name, p.number].filter(Boolean).join(" ");
  const details = [p.set, p.rarity, p.condition].filter(Boolean).join(" · ");
  const price =
    p.price === null || p.price <= 0
      ? "Make an offer"
      : p.wasPrice !== undefined
        ? `${money(p.price)} AUD (was ${money(p.wasPrice)})`
        : `${money(p.price)} AUD`;
  const lines = [
    title,
    details,
    "",
    price,
    `Shop it at Gurk Collectibles: link in bio, or search ${p.sku} on the site.`,
    url,
    freeOver > 0 ? `Free postage in Australia on orders over ${money(freeOver)}.` : "",
    "",
    [...TAGS[categoryOf(p)], "#gurkcollectibles", "#australia"].join(" "),
  ];
  return lines
    .filter((l, i, a) => l !== "" || (a[i - 1] !== "" && i > 0))
    .join("\n")
    .trim();
}
