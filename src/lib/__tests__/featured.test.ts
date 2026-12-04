import { describe, expect, it } from "vitest";
import type { Product } from "../catalogue";
import { baseSku, featuredDeal } from "../featured";

const p = (sku: string, price: number | null, images: string[] = []): Product => ({
  sku, name: "Surging Sparks Booster Box", set: "Surging Sparks", type: "Pokémon sealed", condition: "Sealed",
  language: "English", price, images, stockImage: false, description: "",
});

describe("featuredDeal", () => {
  it("counts the units still for sale and picks one to link to", () => {
    const d = featuredDeal([p("S003", 475), p("S003-2", 475, ["https://x/a.jpg"]), p("S003-3", 475), p("S0031", 9), p("P1", 5)], {});
    expect(d?.left).toBe(3);
    expect(d?.product.sku).toBe("S003-2");
  });
  it("hides when sold out, unpriced or turned off", () => {
    expect(featuredDeal([p("P1", 5)], {})).toBeNull();
    expect(featuredDeal([p("S003", null)], {})).toBeNull();
    expect(featuredDeal([p("S003", 475)], { FEATURED: "none" })).toBeNull();
    expect(featuredDeal([p("P1", 5)], { FEATURED: "p1" })?.left).toBe(1);
  });
  it("strips the unit suffix", () => {
    expect(baseSku("S003-4")).toBe("S003");
    expect(baseSku("S003")).toBe("S003");
  });
});
