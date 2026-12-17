import { describe, expect, it } from "vitest";
import { abnDigits, abnLookupUrl, formatAbn } from "@/lib/abn";

describe("abn", () => {
  it("keeps only the 11 digits", () => {
    expect(abnDigits("12 345 678 901")).toBe("12345678901");
    expect(abnDigits("12345678901")).toBe("12345678901");
  });

  it("rejects anything that isn't 11 digits", () => {
    expect(abnDigits("")).toBeNull();
    expect(abnDigits(undefined)).toBeNull();
    expect(abnDigits("[INSERT YOUR ABN]")).toBeNull();
    expect(abnDigits("1234")).toBeNull();
  });

  it("formats as 2-3-3-3", () => {
    expect(formatAbn("12345678901")).toBe("12 345 678 901");
    expect(formatAbn("not an abn")).toBe("not an abn");
  });

  it("links to ABN Lookup", () => {
    expect(abnLookupUrl("12 345 678 901")).toBe("https://abr.business.gov.au/ABN/View?abn=12345678901");
    expect(abnLookupUrl("")).toBeNull();
  });
});
