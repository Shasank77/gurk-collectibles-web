import { describe, expect, it } from "vitest";
import { wasListedOn } from "../orderLabels";

describe("wasListedOn", () => {
  it("returns the SKUs that were Listed before checkout reserved them", () => {
    expect(wasListedOn({ skus: "P001,S003,C010", prev: "Listed|In stock|Listed" })).toEqual(["P001", "C010"]);
  });
  it("copes with old orders that have no prev", () => {
    expect(wasListedOn({ skus: "P001" })).toEqual([]);
    expect(wasListedOn(undefined)).toEqual([]);
  });
});
