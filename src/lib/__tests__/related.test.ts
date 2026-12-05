import { describe, expect, it } from "vitest";
import type { Product } from "../catalogue";
import { relatedProducts } from "../related";

const p = (sku: string, set: string, price: number | null, type = "Pokémon card"): Product => ({
  sku, name: sku, set, type, condition: "Mint", language: "English", price, images: [], stockImage: false, description: "",
});

describe("relatedProducts", () => {
  const me = p("P1", "151", 50);
  const all = [me, p("P1-2", "151", 50), p("P2", "151", 40), p("P3", "Other", 60), p("P4", "151", null), p("S1", "", 500, "Pokémon sealed"), p("P5", "Other", 1)];
  it("prefers the same set, skips other units and unpriced items", () => {
    const r = relatedProducts(me, all).map((x) => x.sku);
    expect(r[0]).toBe("P2");
    expect(r).not.toContain("P1-2");
    expect(r).not.toContain("P4");
    expect(r).toContain("P3");
    expect(r).not.toContain("S1");
  });
  it("shows one unit per item", () => {
    const r = relatedProducts(p("X", "151", 30), [p("A", "151", 30), p("A-2", "151", 30)]);
    expect(r.map((x) => x.sku)).toEqual(["A"]);
  });
});
