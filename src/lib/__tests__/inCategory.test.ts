import { describe, expect, it } from "vitest";
import { inCategory, type Product } from "../catalogue";

const p = (extra: Partial<Product>): Product => ({
  sku: "X", name: "Umbreon", set: "Eevee Heroes", type: "Pokémon card", condition: "Near Mint", language: "English", price: 10, images: [], description: "", stockImage: false, ...extra,
});

describe("inCategory", () => {
  it("shows a Japanese slab under both Japanese and Graded", () => {
    const slab = p({ language: "Japanese", condition: "PSA 10" });
    expect(inCategory(slab, "japanese")).toBe(true);
    expect(inCategory(slab, "graded")).toBe(true);
    expect(inCategory(slab, "singles")).toBe(false);
  });

  it("keeps a raw Japanese card out of Graded", () => {
    const raw = p({ language: "Japanese" });
    expect(inCategory(raw, "graded")).toBe(false);
    expect(inCategory(raw, "japanese")).toBe(true);
  });
});
