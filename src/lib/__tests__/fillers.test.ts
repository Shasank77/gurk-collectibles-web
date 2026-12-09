import { describe, expect, it } from "vitest";
import { shippingFillers } from "../fillers";
import type { Product } from "../catalogue";

const p = (sku: string, price: number | null, extra: Partial<Product> = {}): Product => ({
  sku, name: `Item ${sku}`, set: "", type: "Pokémon card", condition: "Mint", language: "English", price, images: [], description: "", stockImage: false, ...extra,
});
const slug = (x: Product) => x.sku.toLowerCase();

describe("free-postage fillers", () => {
  const products = [p("A", 5), p("B", 30), p("C", 26), p("D", 49), p("E", 60), p("F", null), p("G", 25, { units: ["G", "G-2"] })];

  it("picks the cheapest items that cover the gap, within a sensible ceiling", () => {
    expect(shippingFillers(products, 25, [], slug).map((f) => f.sku)).toEqual(["G", "C", "B"]);
    // ceiling = 25 + max(20, 12.5) = 45, so D ($49) and E ($60) are left out
    expect(shippingFillers(products, 25, [], slug, 10).map((f) => f.sku)).toEqual(["G", "C", "B"]);
  });

  it("skips items already in the cart (any unit) and returns nothing without a gap", () => {
    expect(shippingFillers(products, 25, ["G-2", "c"], slug).map((f) => f.sku)).toEqual(["B"]);
    expect(shippingFillers(products, 0, [], slug)).toEqual([]);
  });
});
