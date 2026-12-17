import { describe, expect, it } from "vitest";
import { toProduct, titleOf } from "../catalogue";
import type { InventoryRow } from "../inventory/parse";

const base: InventoryRow = { sku: "S020", item: "Charizard EX BREAK Starter Pack (XY BREAKthrough, None • 1)", type: "Sealed", condition: "New", status: "Listed", cost: 5, marketValue: 30, listPrice: 29, compsChecked: "", listedDate: null, soldPrice: null, soldDate: null, fees: null, postage: null, notes: "", photos: "", description: "", stockImage: "" };

describe("rarity placeholders", () => {
  it('drops "None" as a rarity', () => {
    const p = toProduct(base);
    expect(p.rarity).toBeUndefined();
    expect(titleOf(p)).not.toContain("None");
  });

  it("keeps a real rarity", () => {
    expect(toProduct({ ...base, item: "Pikachu ex (Ascended Heroes, Special Illustration Rare • 276/217)" }).rarity).toBe("Special Illustration Rare");
  });
});
