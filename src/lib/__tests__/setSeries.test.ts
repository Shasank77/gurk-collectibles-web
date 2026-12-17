import { describe, expect, it } from "vitest";
import { seriesOf, setsBySeries } from "../setSeries";

const e = (set: string, count = 1, japanese = false) => ({ set, slug: set.toLowerCase(), count, japanese });

describe("set series", () => {
  it("places known sets with their year", () => {
    expect(seriesOf("Surging Sparks")).toEqual({ series: "Scarlet & Violet", year: 2024 });
    expect(seriesOf("SV: 151")).toEqual({ series: "Scarlet & Violet", year: 2023 });
    expect(seriesOf("Silver Tempest Trainer Gallery")).toEqual({ series: "Sword & Shield", year: 2022 });
    expect(seriesOf("Team Rocket")).toEqual({ series: "Classic (1999 to 2003)", year: 2000 });
  });

  it("falls back to the series prefix, then Other sets", () => {
    expect(seriesOf("Scarlet & Violet Promo")).toEqual({ series: "Scarlet & Violet" });
    expect(seriesOf("XY Promos")).toEqual({ series: "XY" });
    expect(seriesOf("Some New Set")).toEqual({ series: "Other sets" });
  });

  it("groups newest series first, Japanese sets together, newest set first inside a group", () => {
    const groups = setsBySeries([e("Paldea Evolved", 5), e("Surging Sparks", 2), e("Pokemon 151", 10, true), e("Mega Evolution"), e("Mystery Box")]);
    expect(groups.map((g) => g.name)).toEqual(["Mega Evolution", "Scarlet & Violet", "Japanese sets", "Other sets"]);
    expect(groups[1].sets.map((s) => s.set)).toEqual(["Surging Sparks", "Paldea Evolved"]);
  });
});
