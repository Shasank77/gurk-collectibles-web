import { describe, expect, it } from "vitest";
import type { Product } from "../catalogue";
import { igCaption } from "../igCaption";

const base: Product = {
  sku: "P001",
  name: "Pikachu ex",
  set: "Surging Sparks",
  number: "276/217",
  rarity: "Special Illustration Rare",
  type: "Card",
  condition: "Near Mint",
  language: "English",
  price: 899,
  images: [],
  description: "",
  stockImage: false,
};

describe("igCaption", () => {
  it("builds a caption with price, code, link and tags", () => {
    const c = igCaption(base, "https://example.com/product/pikachu-ex-p001", 199);
    expect(c.split("\n")[0]).toBe("Pikachu ex 276/217");
    expect(c).toContain("Surging Sparks · Special Illustration Rare · Near Mint");
    expect(c).toContain("$899 AUD");
    expect(c).toContain("search P001");
    expect(c).toContain("Free postage in Australia on orders over $199.");
    expect(c).toContain("#pokemontcg");
    expect(c).not.toMatch(/\n\n\n/);
  });
  it("shows sale and offer prices, and leaves out free postage when it's off", () => {
    expect(igCaption({ ...base, price: 809.1, wasPrice: 899 }, "u", 199)).toContain("$809.10 AUD (was $899)");
    const offer = igCaption({ ...base, price: null }, "u", 0);
    expect(offer).toContain("Make an offer");
    expect(offer).not.toContain("Free postage");
  });
  it("uses coin tags for coins", () => {
    expect(igCaption({ ...base, type: "Coin", number: undefined }, "u", 199)).toContain("#australiancoins");
  });
});
