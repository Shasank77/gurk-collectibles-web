import { categoryOf, type Product } from "@/lib/catalogue";

/**
 * "Shop by Pokémon" pages: the Pokémon buyers search for most. A page exists while at least one item in stock has
 * the Pokémon's name in its title (whole word, so Mew isn't Mewtwo and Eevee isn't Eeveelutions). Add names here.
 */
export const POKEMON = [
  "Charizard", "Pikachu", "Umbreon", "Eevee", "Mewtwo", "Mew", "Gengar", "Rayquaza", "Lugia", "Greninja",
  "Gardevoir", "Lucario", "Sylveon", "Espeon", "Vaporeon", "Jolteon", "Flareon", "Leafeon", "Glaceon", "Snorlax",
  "Dragonite", "Blastoise", "Venusaur", "Gyarados", "Alakazam", "Arcanine", "Ninetales", "Lapras", "Psyduck",
  "Squirtle", "Bulbasaur", "Charmander", "Jigglypuff", "Mimikyu", "Tyranitar", "Garchomp", "Darkrai", "Giratina",
  "Arceus", "Zekrom", "Reshiram", "Kyogre", "Groudon", "Ho-Oh", "Celebi", "Jirachi", "Deoxys", "Latias", "Latios",
  "Dragapult", "Miraidon", "Koraidon", "Zacian", "Zamazenta", "Eternatus", "Clefairy",
  "Magikarp", "Terapagos", "Pecharunt", "Ogerpon", "Meowth", "Togepi", "Scizor", "Lycanroc",
] as const;

export const pokemonSlug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const matcher = (name: string) => new RegExp(`(^|[^\\p{L}])${escape(name)}(?![\\p{L}])`, "iu");

/** Listings (cards and sealed, not coins) whose name has this Pokémon in it, dearest first. */
export function productsFor(products: Product[], name: string): Product[] {
  const re = matcher(name);
  return products
    .filter((p) => categoryOf(p) !== "coins" && re.test(p.name))
    .sort((a, b) => (b.price ?? 0) - (a.price ?? 0));
}

export type PokemonEntry = { name: string; slug: string; count: number; image?: string };

/** Every Pokémon from the list with something in stock, most items first. */
export function pokemonDirectory(products: Product[]): PokemonEntry[] {
  return POKEMON.map((name) => {
    const list = productsFor(products, name);
    return {
      name,
      slug: pokemonSlug(name),
      count: list.length,
      image: list.find((p) => p.images.length && !p.stockImage)?.images[0] ?? list.find((p) => p.images.length)?.images[0],
    };
  })
    .filter((e) => e.count > 0)
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** The Pokémon name for a page slug, or null. */
export const pokemonBySlug = (slug: string) => POKEMON.find((n) => pokemonSlug(n) === slug) ?? null;
