import { describe, expect, it } from "vitest";
import type { Product } from "../catalogue";
import { pokemonBySlug, pokemonDirectory, pokemonSlug, productsFor } from "../pokemon";

const p = (sku: string, name: string, price = 10, extra: Partial<Product> = {}): Product => ({
  sku, name, set: "Surging Sparks", type: "Pokémon card", condition: "Mint", language: "English", price, images: [], description: "", stockImage: false, ...extra,
});

describe("shop by Pokémon", () => {
  const all = [
    p("A", "Pikachu ex", 899),
    p("B", "Surging Sparks Pikachu Booster Bundle", 120),
    p("C", "Mewtwo GX", 30),
    p("D", "Mew ex", 40),
    p("E", "Eeveelutions Premium Collection", 80),
    p("F", "Ho-Oh V", 15),
  ];

  it("matches whole names only", () => {
    expect(productsFor(all, "Mew").map((x) => x.sku)).toEqual(["D"]);
    expect(productsFor(all, "Eevee")).toEqual([]);
    expect(productsFor(all, "Ho-Oh").map((x) => x.sku)).toEqual(["F"]);
  });

  it("sorts dearest first and lists only Pokémon in stock", () => {
    expect(productsFor(all, "Pikachu").map((x) => x.sku)).toEqual(["A", "B"]);
    const dir = pokemonDirectory(all);
    expect(dir[0]).toMatchObject({ name: "Pikachu", count: 2 });
    expect(dir.find((e) => e.name === "Charizard")).toBeUndefined();
  });

  it("round-trips slugs", () => {
    expect(pokemonSlug("Ho-Oh")).toBe("ho-oh");
    expect(pokemonBySlug("ho-oh")).toBe("Ho-Oh");
    expect(pokemonBySlug("missingno")).toBeNull();
  });
});
