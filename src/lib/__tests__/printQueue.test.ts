import { describe, expect, it } from "vitest";
import { printQueue } from "../printQueue";

const o = (
  ref: string,
  created: number,
  extra: Partial<{ refunded: number; shipped: { on: string; tracking: string } | null; cancelRequested: string }> = {},
) => ({
  ref,
  created,
  total: 100,
  refunded: 0,
  shipped: null,
  cancelRequested: "",
  ...extra,
});

describe("printQueue", () => {
  it("keeps unshipped orders, oldest first", () => {
    const { list, held } = printQueue([
      o("B", 2),
      o("A", 1),
      o("S", 0, { shipped: { on: "2026-12-01", tracking: "" } }),
    ]);
    expect(list.map((x) => x.ref)).toEqual(["A", "B"]);
    expect(held).toEqual([]);
  });

  it("holds back cancel requests and full refunds, keeps part refunds", () => {
    const { list, held } = printQueue([
      o("C", 1, { cancelRequested: "2026-12-02" }),
      o("R", 2, { refunded: 100 }),
      o("P", 3, { refunded: 10 }),
    ]);
    expect(list.map((x) => x.ref)).toEqual(["P"]);
    expect(held.map((x) => x.ref)).toEqual(["C", "R"]);
  });
});
