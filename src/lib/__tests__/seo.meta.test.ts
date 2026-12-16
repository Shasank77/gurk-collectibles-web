import { describe, expect, it } from "vitest";
import type { Product } from "../catalogue";
import { productMeta } from "../seo";

const base: Product = { sku: "P1", name: "Gengar", set: "Jet Black Geist", number: "027/070", type: "Pokémon card", condition: "Mint", language: "English", price: 80, images: [], description: "", stockImage: false };

describe("product search titles", () => {
  it("adds the grade and Japanese where buyers search for them", () => {
    expect(productMeta({ ...base, language: "Japanese", condition: "PSA 10" }, 199).title).toBe("Gengar 027/070 Japanese PSA 10 Jet Black Geist");
    expect(productMeta({ ...base, condition: "CGC 9.5" }, 199).title).toBe("Gengar 027/070 CGC 9.5 Jet Black Geist");
    expect(productMeta(base, 199).title).toBe("Gengar 027/070 Jet Black Geist");
  });
  it("describes price, photos and postage", () => {
    expect(productMeta({ ...base, images: ["a"] }, 199).description).toBe(
      "Buy Gengar 027/070 (Jet Black Geist), Mint, for $80.00 incl. GST. Photos are of the exact item you'll receive. Ships from Grafton NSW within 2 business days, free postage over $199.",
    );
    expect(productMeta({ ...base, price: null, stockImage: true, images: ["a"] }, 0).description).toBe(
      "Gengar 027/070 (Jet Black Geist), Mint. Ships from Grafton NSW within 2 business days.",
    );
  });
});
