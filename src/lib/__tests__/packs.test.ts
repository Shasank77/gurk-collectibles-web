import { describe, expect, it } from "vitest";
import type { Product } from "../catalogue";
import { packCount, pricePerPack } from "../packs";

const p = (name: string, o: Partial<Product> = {}): Product => ({
  sku: "S1", name, set: "", type: "Sealed", condition: "Sealed", language: "English", price: 449, images: [], stockImage: false,
  description: "", ...o,
});

describe("packCount", () => {
  it("knows the standard English boxes", () => {
    expect(packCount(p("Surging Sparks Booster Box"))).toBe(36);
    expect(packCount(p("Mega Evolution ETB [Mega Lucario]"))).toBe(9);
    expect(packCount(p("Ascended Heroes Elite Trainer Box"))).toBe(9);
    expect(packCount(p("151 Booster Bundle"))).toBe(6);
    expect(packCount(p("2-Pack Blister [Raikou] (3-tab)"))).toBe(2);
  });
  it("skips anything that varies or mixes products", () => {
    expect(packCount(p("Pokémon Center Elite Trainer Box"))).toBeNull();
    expect(packCount(p("Costco Pokemon Prismatic Evolutions 2-Pack Trainer Box and Booster Bundle"))).toBeNull();
    expect(packCount(p("2-Pack Blister Pack [Team Rocket's Articuno, Zapdos & Tyranitar]"))).toBeNull();
    expect(packCount(p("Booster Box Case"))).toBeNull();
    expect(packCount(p("Charizard ex Premium Collection"))).toBeNull();
    expect(packCount(p("Terastal Festival Booster Box", { language: "Japanese" }))).toBeNull();
    expect(packCount(p("Charizard ex", { type: "Pokémon card" }))).toBeNull();
  });
});

describe("pricePerPack", () => {
  it("divides the price by the packs, to the cent", () => {
    expect(pricePerPack(p("Surging Sparks Booster Box"))).toEqual({ packs: 36, each: 12.47 });
  });
  it("is null with no price", () => {
    expect(pricePerPack(p("Surging Sparks Booster Box", { price: null }))).toBeNull();
  });
});
