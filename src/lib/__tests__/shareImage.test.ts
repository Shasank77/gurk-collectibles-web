import { describe, expect, it } from "vitest";
import type { Product } from "../catalogue";
import { listingShare } from "../shareImage";
import { buyerQuotes } from "../buyerQuotes";

const drive = (id: string) => `https://lh3.googleusercontent.com/d/${id.padEnd(24, "x")}`;
const p = (sku: string, price: number, images: string[] = []): Product => ({
  sku, name: sku, set: "Surging Sparks", type: "Pokémon card", condition: "Near Mint", language: "English", price, images, stockImage: false, description: "",
});

describe("share image for set and category pages", () => {
  it("uses the priciest item that has a photo", () => {
    const share = listingShare([p("A", 900), p("B", 300, [drive("bbb")]), p("C", 50, [drive("ccc")])], "T", "D", "/sets/x");
    const og = share.openGraph as { images: { url: string }[]; url: string };
    expect(og.images[0].url).toContain("/img/bbb");
    expect(og.images[0].url).toContain("w=1200");
    expect(og.url).toBe("/sets/x");
  });
  it("falls back to the brand card when nothing has a photo", () => {
    const og = listingShare([p("A", 10)], "T", "D", "/shop/x").openGraph as { images: { url: string }[] };
    expect(og.images[0].url).toBe("/og.jpg");
  });
});

describe("buyer quotes", () => {
  it("has a few short quotes to show", () => {
    expect(buyerQuotes.length).toBeGreaterThanOrEqual(3);
    for (const q of buyerQuotes) expect(q.length).toBeLessThan(200);
  });
});
