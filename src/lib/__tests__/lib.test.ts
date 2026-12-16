import { describe, expect, it } from "vitest";
import { gstIncluded, formatAUD } from "../money";
import { requiredTier } from "../shipping";
import { categoryOf, slugOf, getBySkuInSlug, getProductBySlug, getProducts, splitItemName, toProduct, isPublic, ebayLinkOf, type Product } from "../catalogue";
import type { InventoryRow } from "../inventory/parse";

const card: Product = { sku: "P001", name: "Charizard ex", set: "151", number: "199/165", type: "Pokémon card", condition: "Near Mint", language: "English", price: 100, images: [], description: "", stockImage: false };

describe("money", () => {
  it("takes 1/11 as GST", () => {
    expect(gstIncluded(110)).toBe(10);
    expect(gstIncluded(55)).toBe(5);
    expect(gstIncluded(29.99)).toBe(2.73);
  });
  it("formats AUD", () => expect(formatAUD(1234.5)).toBe("$1,234.50"));
});

describe("shipping tiers (rules D1, D2)", () => {
  it.each([[5, "letter"], [19.99, "letter"], [20, "tracked"], [99.99, "tracked"], [100, "signature"], [500, "signature"]])(
    "$%s -> %s", (total, id) => expect(requiredTier(total).id).toBe(id),
  );
});

describe("catalogue", () => {
  it("categorises", () => {
    expect(categoryOf(card)).toBe("singles");
    expect(categoryOf({ ...card, condition: "PSA 10" })).toBe("graded");
    expect(categoryOf({ ...card, type: "Pokémon sealed", condition: "Sealed" })).toBe("sealed");
    expect(categoryOf({ ...card, language: "Japanese" })).toBe("japanese");
  });
  it("builds stable slugs", () => expect(slugOf({ ...card, name: "Pokémon Café" })).toBe("pokemon-cafe-151-199-165-p001"));
  it("round-trips every product slug", async () => {
    const products = await getProducts();
    expect(products.length).toBeGreaterThan(100);
    for (const p of products.slice(0, 50)) expect((await getProductBySlug(slugOf(p)))?.sku).toBe(p.sku);
  });
  it("finds an item by the SKU at the end of an old address, after its name is corrected", async () => {
    expect((await getBySkuInSlug("temporal-forces-elite-trainer-box-walking-temporal-forces-s015"))?.sku).toBe("S015");
    expect((await getBySkuInSlug("anything-else-s015"))?.sku).toBe("S015");
    expect(await getBySkuInSlug("no-such-item-zz999")).toBeUndefined();
  });
  it("splits Collectr names", () => {
    expect(splitItemName("Baxcalibur (Paldea Evolved, Illustration Rare • 210/193)")).toEqual({ name: "Baxcalibur", set: "Paldea Evolved", rarity: "Illustration Rare", number: "210/193", language: "English" });
    expect(splitItemName("Paldea Evolved Elite Trainer Box (Paldea Evolved)")).toMatchObject({ name: "Paldea Evolved Elite Trainer Box", set: "Paldea Evolved" });
    expect(splitItemName("Dragonite (EB Games Exclusive) (Miscellaneous Cards & Products, Promo • 131/195)")).toMatchObject({ name: "Dragonite (EB Games Exclusive)", set: "", rarity: "Promo", number: "131/195" });
    expect(splitItemName("Erika's Vileplume (JP) (Gym Heroes (Japanese), Rare • 045)").language).toBe("Japanese");
    expect(splitItemName("Machop Base Set 52/102 Shadowless")).toEqual({ name: "Machop Base Set 52/102 Shadowless", set: "", language: "English" });
  });
  it("only publishes safe fields from public rows", () => {
    const row: InventoryRow = { sku: "X1", item: "Eevee (SV Promo, Promo • 173)", type: "Pokémon card", condition: "Near Mint • Holofoil", status: "Listed", cost: 5, marketValue: 30, listPrice: 29, compsChecked: "secret comps", listedDate: null, soldPrice: null, soldDate: null, fees: null, postage: null, notes: "secret note", photos: "https://img.example/a.jpg not-a-url", description: "Centred, sharp corners.", stockImage: "https://images.example/stock.png" };
    expect(isPublic(row)).toBe(true);
    expect(isPublic({ ...row, status: "Sold" })).toBe(false);
    expect(isPublic({ ...row, status: "Keep (PC)" })).toBe(false);
    expect(isPublic({ ...row, status: "Removed" })).toBe(false);
    const p = toProduct(row);
    expect(p.description).toBe("Centred, sharp corners.");
    const six = Array.from({ length: 6 }, (_, i) => `https://img.example/${i}.jpg`).join(" ");
    expect(toProduct({ ...row, photos: six }).images).toHaveLength(5);
    // Own photos always win over the stock scan; the stock scan is used (and flagged) only with no photos.
    expect(p.stockImage).toBe(false);
    expect(toProduct({ ...row, photos: "" })).toMatchObject({ images: ["https://images.example/stock.png"], stockImage: true });
    expect(toProduct({ ...row, photos: "", stockImage: "none" })).toMatchObject({ images: [], stockImage: false });
    expect(JSON.stringify(p)).not.toMatch(/secret|"cost"|marketValue/);
    expect(p).toMatchObject({ price: 29, condition: "Near Mint, Holofoil", images: ["https://img.example/a.jpg"] });
    expect(ebayLinkOf(p)).toContain("_ssn=gurkcollectibles");
  });
});
