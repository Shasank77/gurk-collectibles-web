import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Load the Apps Script file and pull out its pure helpers (no Google services needed for these).
const code = readFileSync("scripts/apps-script/Code.gs", "utf8");
const gs = new Function(`${code}; return { cardQuery_, pickCard_, sealedQuery_, pickGroup_, pickSealed_, pickSingle_, largeImage_ };`)() as {
  cardQuery_: (item: string, type: string) => { name: string; set: string; number: string; total: string } | null;
  pickCard_: (q: object, cards: object[]) => { id: string } | null;
  sealedQuery_: (item: string, type: string) => { name: string; set: string } | null;
  pickGroup_: (set: string, groups: Group[]) => Group | null;
  pickSealed_: (name: string, products: Prod[]) => Prod | null;
  pickSingle_: (q: object, products: Prod[]) => Prod | null;
  largeImage_: (url: string) => string;
};

type Group = { groupId: number; name: string };
type Prod = { productId: number; name: string; imageUrl: string; extendedData?: { name: string; value: string }[] };
const sealed = (productId: number, name: string): Prod => ({ productId, name, imageUrl: `https://tcgplayer-cdn.tcgplayer.com/product/${productId}_200w.jpg`, extendedData: [{ name: "UPC", value: "1" }] });
const card = (productId: number, name: string, number: string): Prod => ({ ...sealed(productId, name), extendedData: [{ name: "Number", value: number }, { name: "Rarity", value: "Rare" }] });
const groups: Group[] = [
  { groupId: 23651, name: "SV08: Surging Sparks" },
  { groupId: 23237, name: "SV: Scarlet & Violet 151" },
  { groupId: 23120, name: "SV02: Paldea Evolved" },
  { groupId: 2374, name: "Miscellaneous Cards & Products" },
  { groupId: 24380, name: "ME01: Mega Evolution" },
];

describe("Apps Script stock image matching", () => {
  it("reads name, set and number from Collectr-style names", () => {
    expect(gs.cardQuery_("Baxcalibur (Paldea Evolved, Illustration Rare • 210/193)", "Pokémon card")).toEqual({ name: "Baxcalibur", set: "Paldea Evolved", number: "210", total: "193" });
    expect(gs.cardQuery_("Machoke (Base Expansion Pack, Uncommon • 042/128)", "Pokémon card")).toMatchObject({ number: "42", total: "128" });
    expect(gs.cardQuery_("Ash-Greninja ex (XY Promos, Promo • XY133)", "Pokémon card")).toMatchObject({ name: "Ash-Greninja ex", number: "XY133", total: "" });
    expect(gs.cardQuery_("Starmie V (Astral Radiance Trainer Gallery, Ultra Rare • TG13/TG30)", "Pokémon card")).toMatchObject({ number: "TG13" });
    expect(gs.cardQuery_("Team Rocket's Zapdos (EB Games Exclusive) (Miscellaneous Cards & Products, Promo • 070/182)", "Pokémon card")).toMatchObject({ name: "Team Rocket's Zapdos", set: "", number: "70" });
    expect(gs.cardQuery_("Gothitelle - 211 (Scarlet & Violet Promo, Promo • 211)", "Pokémon card")).toMatchObject({ name: "Gothitelle", number: "211" });
  });
  it("skips Japanese cards, sealed product, coins and names without a number", () => {
    expect(gs.cardQuery_("Gengar (JP) (Jet Black Geist, Rare • 027/070)", "Pokémon card")).toBeNull();
    expect(gs.cardQuery_("Surging Sparks Booster Box (Surging Sparks)", "Pokémon sealed")).toBeNull();
    expect(gs.cardQuery_("1986 2c coin PCGS MS66RD", "Coin")).toBeNull();
    expect(gs.cardQuery_("Machop Base Set 52/102 Shadowless", "Pokémon card")).toBeNull();
  });
  it("prefers the same set, then the same printed total, else only a single result", () => {
    const q = gs.cardQuery_("Charizard ex (Obsidian Flames, Hyper Rare • 228/197)", "Pokémon card")!;
    const a = { id: "a", set: { name: "Obsidian Flames", printedTotal: 197 } };
    const b = { id: "b", set: { name: "Other", printedTotal: 197 } };
    expect(gs.pickCard_(q, [b, a])?.id).toBe("a");
    expect(gs.pickCard_({ ...q, set: "Typo set" }, [b, { id: "c", set: { name: "X", printedTotal: 100 } }])?.id).toBe("b");
    expect(gs.pickCard_({ ...q, set: "Typo set", total: "" }, [a, b])).toBeNull();
    expect(gs.pickCard_(q, [])).toBeNull();
  });
});

describe("Apps Script sealed images (TCGCSV)", () => {
  it("reads sealed names and skips singles and Japanese product", () => {
    expect(gs.sealedQuery_("Surging Sparks Booster Box (Surging Sparks)", "Pokémon sealed")).toEqual({ name: "Surging Sparks Booster Box", set: "Surging Sparks" });
    expect(gs.sealedQuery_("Hot Air Arena Booster Box (JP) (Hot Air Arena)", "Pokémon sealed")).toBeNull();
    expect(gs.sealedQuery_("Nidoking (SV: 151, Illustration Rare • 174/165)", "Pokémon card")).toBeNull();
  });
  it("finds the set's group, ignoring TCGplayer's code prefix", () => {
    expect(gs.pickGroup_("Surging Sparks", groups)?.groupId).toBe(23651);
    expect(gs.pickGroup_("SV: 151", groups)?.groupId).toBe(23237);
    expect(gs.pickGroup_("Mega Evolution", groups)?.groupId).toBe(24380);
    expect(gs.pickGroup_("Miscellaneous Cards & Products", groups)?.groupId).toBe(2374);
    expect(gs.pickGroup_("Unknown Set", groups)?.groupId).toBe(2374);
  });
  it("picks the closest sealed product and never a single card", () => {
    const list = [
      sealed(565606, "Surging Sparks Booster Box"),
      sealed(580708, "Surging Sparks Booster Box Case"),
      sealed(565630, "Surging Sparks Elite Trainer Box"),
      sealed(1, "Surging Sparks Pokemon Center Elite Trainer Box"),
      card(2, "Surging Sparks Booster Box", "1/191"),
    ];
    expect(gs.pickSealed_("Surging Sparks Booster Box", list)?.productId).toBe(565606);
    expect(gs.pickSealed_("Surging Sparks Elite Trainer Box", list)?.productId).toBe(565630);
    expect(gs.pickSealed_("Surging Sparks Pokémon Center Elite Trainer Box", list)?.productId).toBe(1);
    expect(gs.pickSealed_("Temporal Forces Elite Trainer Box [Walking", [sealed(9, "Temporal Forces Elite Trainer Box [Walking Wake]"), sealed(10, "Temporal Forces Elite Trainer Box [Iron Leaves]")])?.productId).toBe(9);
    expect(gs.pickSealed_("Kyurem V Box", list)).toBeNull();
  });
  it("falls back to TCGplayer for singles by number and name", () => {
    const list = [card(5, "Pikachu ex - 238/191", "238/191"), card(6, "Pikachu", "057/191"), sealed(7, "Pikachu ex Box")];
    expect(gs.pickSingle_({ name: "Pikachu ex", number: "238" }, list)?.productId).toBe(5);
    expect(gs.pickSingle_({ name: "Pikachu", number: "57" }, list)?.productId).toBe(6);
    expect(gs.pickSingle_({ name: "Raichu", number: "57" }, list)).toBeNull();
    expect(gs.pickSingle_({ name: "Pikachu", number: "1" }, null as unknown as Prod[])).toBeNull();
  });
  it("asks for the bigger TCGplayer image", () => {
    expect(gs.largeImage_("https://tcgplayer-cdn.tcgplayer.com/product/565606_200w.jpg")).toBe("https://tcgplayer-cdn.tcgplayer.com/product/565606_in_1000x1000.jpg");
  });
});
