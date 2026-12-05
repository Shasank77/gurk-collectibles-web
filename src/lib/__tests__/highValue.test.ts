import { describe, expect, it } from "vitest";
import { HIGH_VALUE_MARK, highValueToPack, isHighValue, orderNote, requiredTier } from "@/lib/shipping";

describe("high-value orders", () => {
  it("starts at $100, the same point as the signature postage tier", () => {
    expect(isHighValue(99.99)).toBe(false);
    expect(isHighValue(100)).toBe(true);
    expect(requiredTier(100).id).toBe("signature");
  });

  it("flags the Sheet note only for high-value orders", () => {
    expect(orderNote("cs_1", false)).toBe("Website order cs_1");
    expect(orderNote("cs_1", true)).toContain(HIGH_VALUE_MARK);
    expect(orderNote("cs_1", true)).toContain("Record Packing Video + Void Seal + AusPost Signature");
    expect(orderNote("cs_1", true)).toContain("Tracked + Signature + Extra Cover");
  });

  it("lists recent flagged sales for the dashboard, newest first", () => {
    const row = (sku: string, soldDate: string, notes: string, status = "Sold") => ({ sku, item: sku, status, soldDate, soldPrice: 120, notes });
    const rows = [
      row("A", "2026-12-01", orderNote("cs_a", true)),
      row("B", "2026-12-04", orderNote("cs_b", true)),
      row("C", "2026-12-04", orderNote("cs_c", false)),
      row("D", "2026-11-01", orderNote("cs_d", true)),
      row("E", "2026-12-04", orderNote("cs_e", true), "Listed"),
    ];
    expect(highValueToPack(rows, new Date("2026-12-05T00:00:00Z")).map((r) => r.sku)).toEqual(["B", "A"]);
  });
});
