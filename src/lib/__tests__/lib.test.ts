import { describe, expect, it } from "vitest";
import { gstIncluded, formatAUD } from "../money";
import { requiredTier } from "../shipping";
import { categoryOf, slugOf, getProductBySlug, getProducts, type Product } from "../catalogue";

const card: Product = { sku: "P001", name: "Charizard ex", set: "151", number: "199/165", type: "Pokémon card", condition: "Near Mint", language: "English", price: 100, quantity: 1 };

describe("money", () => {
  it("takes 1/11 as GST", () => {
    expect(gstIncluded(110)).toBe(10);
    expect(gstIncluded(55)).toBe(5);
    expect(gstIncluded(29.99)).toBe(2.73);
  });
  it("formats AUD", () => expect(formatAUD(1234.5)).toBe("$1,234.50"));
});

describe("shipping tiers (rules D1, D2)", () => {
  it.each([[5, "letter"], [19.99, "letter"], [20, "tracked"], [99.99, "tracked"], [100, "signature"], [500, "signature"]])(
    "$%s -> %s", (total, id) => expect(requiredTier(total).id).toBe(id),
  );
});

describe("catalogue", () => {
  it("categorises", () => {
    expect(categoryOf(card)).toBe("singles");
    expect(categoryOf({ ...card, condition: "PSA 10" })).toBe("graded");
    expect(categoryOf({ ...card, type: "Pokémon sealed", condition: "Sealed" })).toBe("sealed");
    expect(categoryOf({ ...card, language: "Japanese" })).toBe("japanese");
  });
  it("builds stable slugs", () => expect(slugOf({ ...card, name: "Pokémon Café" })).toBe("pokemon-cafe-151-199-165-p001"));
  it("round-trips every product slug", () => {
    for (const p of getProducts()) expect(getProductBySlug(slugOf(p))?.sku).toBe(p.sku);
  });
});
