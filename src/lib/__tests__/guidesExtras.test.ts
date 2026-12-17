import { describe, expect, it } from "vitest";
import { guideDate, guides } from "@/lib/guides";
import { llmsTxt } from "@/lib/llmsTxt";

describe("guides", () => {
  it("formats dates as Australian calendar dates", () => {
    expect(guideDate("2026-12-17")).toBe("17 December 2026");
    expect(guideDate("not a date")).toBe("not a date");
  });

  it("every guide has ISO dates, updated no earlier than published", () => {
    for (const g of guides) {
      expect(g.published).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(g.updated).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(g.updated >= g.published).toBe(true);
    }
  });
});

describe("llmsTxt", () => {
  const txt = llmsTxt({
    name: "Gurk Collectibles",
    url: "https://example.com",
    tagline: "Pokémon cards.",
    location: "Grafton, NSW",
    ebayUrl: "https://ebay.example/store",
    freeShippingOver: 199,
    categories: [{ slug: "sealed", name: "Sealed", blurb: "Boxes." }],
  });

  it("starts with the H1 and summary", () => {
    expect(txt.startsWith("# Gurk Collectibles\n\n> Pokémon cards.")).toBe(true);
    expect(txt).toContain("Free shipping on orders over $199.");
  });

  it("links categories, guides and policies with absolute URLs", () => {
    expect(txt).toContain("- [Sealed](https://example.com/shop/sealed): Boxes.");
    for (const g of guides) expect(txt).toContain(`https://example.com/guides/${g.slug}`);
    expect(txt).toContain("https://example.com/payments");
  });
});
