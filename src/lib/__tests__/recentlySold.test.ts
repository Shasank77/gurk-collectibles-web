import { describe, expect, it } from "vitest";
import { recentlySold, type SoldProduct } from "../catalogue";

const s = (sku: string, name: string, soldOn?: string): SoldProduct => ({
  sku, name, set: "", type: "Pokémon card", condition: "Mint", language: "English", price: 10, images: [], stockImage: false, description: "",
  ...(soldOn && { soldOn }),
});

describe("recently sold", () => {
  const sold = [
    s("P1", "Pikachu", "2026-12-18"),
    s("P2", "Charizard ex", "2026-12-10"),
    s("P3", "Pikachu", "2026-12-05"),
    s("P4", "Mew", "2026-10-01"),
    s("P5", "Eevee"),
    s("P6", "Future", "2026-12-25"),
  ];
  it("keeps the last 30 days, newest first, one per name, skipping undated and future rows", () => {
    expect(recentlySold(sold, "2026-12-19").map((p) => p.sku)).toEqual(["P1", "P2"]);
  });
  it("limits the count", () => {
    expect(recentlySold(sold, "2026-12-19", 30, 1).map((p) => p.sku)).toEqual(["P1"]);
  });
});
