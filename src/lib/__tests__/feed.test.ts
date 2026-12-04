import { describe, expect, it } from "vitest";
import type { Product } from "../catalogue";
import { feedItems, googleFeed } from "../feed";

const p = (o: Partial<Product>): Product => ({
  sku: "P001", name: "Pikachu ex", set: "Ascended Heroes", number: "276/217", rarity: "Special Illustration Rare",
  type: "Pokémon card", condition: "Near Mint", language: "English", price: 798, images: ["https://x/a.jpg", "https://x/b.jpg"],
  description: "", stockImage: false, ...o,
});

describe("Google product feed", () => {
  it("keeps only priced items with a photo that sell on the site", () => {
    const items = feedItems([
      p({}),
      p({ sku: "P2", price: null }),
      p({ sku: "P3", images: [] }),
      p({ sku: "N1", type: "Coin" }),
    ], { EBAY_ONLY_CATEGORIES: "coins" });
    expect(items.map((i) => i.sku)).toEqual(["P001"]);
  });

  it("writes the required fields and escapes text", () => {
    const xml = googleFeed([p({ name: "Team Rocket's <Zapdos> & co" }), p({ sku: "S1", type: "Sealed product", name: "ETB" })], "https://shop.test", "Gurk");
    expect(xml).toContain("<g:id>P001</g:id>");
    expect(xml).toContain("<g:price>798.00 AUD</g:price>");
    expect(xml).toContain("<g:image_link>https://x/a.jpg</g:image_link>");
    expect(xml).toContain("<g:additional_image_link>https://x/b.jpg</g:additional_image_link>");
    expect(xml).toContain("Team Rocket&apos;s &lt;Zapdos&gt; &amp; co");
    expect(xml).toMatch(/<g:id>S1<\/g:id>[\s\S]*<g:condition>new<\/g:condition>/);
    expect(xml).toContain("<g:condition>used</g:condition>");
    expect(xml).toContain("<link>https://shop.test/product/");
    expect(xml).not.toMatch(/cost|profit|market/i);
  });
});
