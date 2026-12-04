import { describe, expect, it } from "vitest";
import { altOf, photoLabels, type Product } from "../catalogue";

const p = (o: Partial<Product>): Product => ({
  sku: "P1", name: "Charizard ex", set: "Obsidian Flames", number: "223/197", rarity: "SIR", type: "Pokémon card",
  condition: "Near Mint", language: "English", price: 100, images: ["a", "b", "c", "d"], stockImage: false, description: "", ...o,
});

describe("altOf (rulebook L1)", () => {
  it("orders set, name, number, condition, then the view", () => {
    expect(altOf(p({}), "front")).toBe("Obsidian Flames Charizard ex 223/197 Near Mint, front");
  });
  it("puts a year from the name first", () => {
    expect(altOf(p({ name: "2022 Australia Railways coin", set: "", number: undefined, condition: "Slabbed", type: "Coin" }))).toBe(
      "2022 Australia Railways coin Slabbed",
    );
  });
});

describe("photoLabels", () => {
  it("labels front, back and details", () => {
    expect(photoLabels(p({}))).toEqual(["front", "back", "detail 1", "detail 2"]);
  });
  it("labels the grading label on slabs", () => {
    expect(photoLabels(p({ condition: "CGC 9.5" }))).toEqual(["front", "back", "grading label", "detail 1"]);
  });
  it("marks stock images", () => {
    expect(photoLabels(p({ stockImage: true, images: ["x"] }))).toEqual(["front (official image)"]);
  });
});
