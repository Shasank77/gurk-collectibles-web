import { describe, expect, it } from "vitest";
import { RECENT_MAX, leftOffItems, parseRecent, pushRecent } from "../recent";

const r = (slug: string) => ({ slug, name: slug, price: "$1.00" });

describe("recently viewed", () => {
  it("moves a re-viewed item to the front and caps the list", () => {
    expect(pushRecent([r("a"), r("b"), r("c")], r("b")).map((x) => x.slug)).toEqual(["b", "a", "c"]);
    const many = Array.from({ length: 20 }, (_, i) => r(`s${i}`));
    expect(pushRecent(many, r("new"))).toHaveLength(RECENT_MAX);
  });
  it("ignores junk in storage", () => {
    expect(parseRecent(null)).toEqual([]);
    expect(parseRecent("{bad")).toEqual([]);
    expect(parseRecent(JSON.stringify([r("a"), { nope: 1 }, null]))).toEqual([r("a")]);
  });
});

describe("empty cart picks", () => {
  it("puts saved items first, drops repeats and limits the count", () => {
    expect(leftOffItems([r("a"), r("b")], [r("b"), r("c"), r("d")], 3).map((x) => x.slug)).toEqual(["a", "b", "c"]);
    expect(leftOffItems([], [])).toEqual([]);
  });
});
