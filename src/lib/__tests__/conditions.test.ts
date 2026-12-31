import { describe, expect, it } from "vitest";
import { certLookup, conditionAnchor, conditionGroup, joinCondition, splitCondition } from "../conditions";
import { filterProducts, parseBrowse, browseHref } from "../browse";
import type { Product } from "../catalogue";

describe("conditionGroup", () => {
  it("maps old and new wording to the three grades", () => {
    expect(conditionGroup("Mint • Holofoil")).toBe("Mint");
    expect(conditionGroup("Near Mint • Holofoil")).toBe("Mint");
    expect(conditionGroup("Lightly Played")).toBe("Lightly Played");
    expect(conditionGroup("Moderately Played • Normal")).toBe("Heavily Played");
    expect(conditionGroup("Damaged")).toBe("Heavily Played");
  });
  it("leaves slabs, sealed and unknowns alone", () => {
    expect(conditionGroup("CGC 9.5")).toBeNull();
    expect(conditionGroup("PSA 10 Mint")).toBeNull();
    expect(conditionGroup("Sealed")).toBeNull();
    expect(conditionGroup("Not stated")).toBeNull();
  });
});

describe("split and join", () => {
  it("round-trips grade and finish", () => {
    expect(splitCondition("Mint • Holofoil")).toEqual({ grade: "Mint", finish: "Holofoil" });
    expect(joinCondition("Lightly Played", "Reverse Holofoil")).toBe("Lightly Played • Reverse Holofoil");
    expect(joinCondition("Mint", " ")).toBe("Mint");
  });
});

describe("shop condition filter", () => {
  const p = (sku: string, condition: string): Product => ({
    sku, name: sku, set: "", type: "Pokémon card", condition, language: "English", price: 10, images: [], stockImage: false, description: "",
  });
  it("filters by ?cond= and keeps it in links", () => {
    const b = parseBrowse({ cond: "lightly-played" });
    expect(b.cond).toBe("Lightly Played");
    expect(filterProducts([p("A", "Mint"), p("B", "Lightly Played • Holofoil"), p("C", "PSA 10")], b).map((x) => x.sku)).toEqual(["B"]);
    expect(browseHref("/shop", b)).toBe("/shop?cond=lightly-played");
    expect(parseBrowse({ cond: "junk" }).cond).toBeNull();
  });
});

describe("parseGraded", async () => {
  const { parseGraded } = await import("../conditions");
  it("reads company and grade", () => {
    expect(parseGraded("CGC 9.5")).toEqual({ company: "CGC", grade: "9.5" });
    expect(parseGraded("PSA Gem Mint 10")).toEqual({ company: "PSA", grade: "10" });
    expect(parseGraded("Beckett 9")).toEqual({ company: "BGS", grade: "9" });
    expect(parseGraded("Mint • Holofoil")).toBeNull();
  });
});

describe("conditionAnchor", () => {
  it("points each card condition at its guide section", () => {
    expect(conditionAnchor("Mint • Holofoil")).toBe("mint");
    expect(conditionAnchor("Raw NM")).toBe("mint");
    expect(conditionAnchor("Lightly Played")).toBe("lightly-played");
    expect(conditionAnchor("HP")).toBe("heavily-played");
    expect(conditionAnchor("PSA 10")).toBe("graded");
    expect(conditionAnchor("CGC Pristine 10")).toBe("graded");
  });
  it("has no section for sealed or coins", () => {
    expect(conditionAnchor("Sealed")).toBeNull();
    expect(conditionAnchor("UNC")).toBeNull();
  });
});

describe("certLookup", () => {
  it("links PSA, CGC and Beckett slabs to the company's own cert check", () => {
    expect(certLookup("PSA 10")).toEqual({ company: "PSA", url: "https://www.psacard.com/cert" });
    expect(certLookup("CGC Pristine 10")?.company).toBe("CGC");
    expect(certLookup("Beckett 9.5")?.company).toBe("BGS");
  });
  it("gives nothing for raw cards, sealed items or companies without a known lookup", () => {
    expect(certLookup("Mint")).toBeNull();
    expect(certLookup("Sealed")).toBeNull();
    expect(certLookup("ACE 10")).toBeNull();
  });
});
