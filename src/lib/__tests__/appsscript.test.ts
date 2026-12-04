import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Load the Apps Script file and pull out its pure helpers (no Google services needed for these).
const code = readFileSync("scripts/apps-script/Code.gs", "utf8");
const gs = new Function(`${code}; return { cardQuery_, pickCard_ };`)() as {
  cardQuery_: (item: string, type: string) => { name: string; set: string; number: string; total: string } | null;
  pickCard_: (q: object, cards: object[]) => { id: string } | null;
};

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
