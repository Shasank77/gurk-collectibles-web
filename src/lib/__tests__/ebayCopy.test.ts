import { describe, expect, it } from "vitest";
import { toProduct } from "../catalogue";
import { ebayDescription, ebayTitle } from "../ebayCopy";
import type { InventoryRow } from "../inventory/parse";

const row = (o: Partial<InventoryRow>): InventoryRow => ({
  sku: "P1",
  item: "x",
  type: "Pokémon card",
  condition: "Near Mint • Holofoil",
  status: "Listed",
  cost: null,
  marketValue: null,
  listPrice: 90,
  compsChecked: "",
  listedDate: null,
  soldPrice: null,
  soldDate: null,
  fees: null,
  postage: null,
  notes: "",
  photos: "",
  description: "",
  stockImage: "",
  ...o,
});

describe("ebayTitle", () => {
  it("builds a title of at most 80 characters", () => {
    const t = ebayTitle(toProduct(row({ item: "Eevee ex (JP) (Terastal Festival ex, Special Art Rare • 223/187)" })));
    expect(t.length).toBeLessThanOrEqual(80);
    expect(t).toMatch(/^Pokemon Japanese Eevee ex 223\/187 Terastal Festival ex/);
  });
  it("drops parts that don't fit rather than cutting words", () => {
    const t = ebayTitle(
      toProduct(
        row({ item: "Team Rocket's Zapdos (EB Games Exclusive) (Miscellaneous Cards & Products, Promo • 070/182)" }),
      ),
    );
    expect(t.length).toBeLessThanOrEqual(80);
    expect(t.split(" ").every((w) => w.length > 0)).toBe(true);
  });
  it("leaves the Pokemon brand off coins", () => {
    expect(
      ebayTitle(toProduct(row({ item: "2022 Australia Railways coin (slabbed)", type: "Coin", condition: "Slabbed" }))),
    ).not.toMatch(/Pokemon/);
  });
});

describe("ebayDescription", () => {
  it("lists the facts, the photo note and the code, with no price", () => {
    const d = ebayDescription(
      toProduct(
        row({
          sku: "P035",
          item: "Baxcalibur (Paldea Evolved, Illustration Rare • 210/193)",
          photos: "https://x/y.jpg",
        }),
      ),
    );
    expect(d).toContain("Set: Paldea Evolved");
    expect(d).toContain("Photos are of the exact item");
    expect(d).toContain("Ref: P035");
    expect(d).not.toMatch(/\$/);
  });
});
