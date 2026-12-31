import { describe, expect, it } from "vitest";
import { addBusinessDays, announcement, christmasBanner, christmasLine, deliveryEstimate, EVERGREEN_BANNER, sydneyToday } from "@/lib/delivery";

describe("sydneyToday", () => {
  it("uses Sydney time, not UTC", () => {
    // 21:34 UTC on 5 Dec is 8:34 AM on 6 Dec in Sydney.
    expect(sydneyToday(new Date("2026-12-05T21:34:00Z"))).toEqual({ y: 2026, m: 12, d: 6 });
  });
});

describe("addBusinessDays", () => {
  it("skips weekends and Christmas holidays", () => {
    // Mon 21 Dec + 4 business days: Tue 22, Wed 23, Thu 24, (Fri 25 holiday, weekend, Mon 28 for Boxing Day) Tue 29.
    expect(addBusinessDays(new Date(Date.UTC(2026, 11, 21)), 4).toISOString().slice(0, 10)).toBe("2026-12-29");
  });

  it("skips the weekday holiday added when one falls on a weekend", () => {
    const next = (y: number, m: number, d: number) => addBusinessDays(new Date(Date.UTC(y, m - 1, d)), 1).toISOString().slice(0, 10);
    expect(next(2027, 12, 24)).toBe("2027-12-29"); // Christmas Saturday, Boxing Day Sunday: Mon 27 and Tue 28 off
    expect(next(2022, 12, 23)).toBe("2022-12-28"); // Christmas Sunday: Mon 26 and Tue 27 off
    expect(next(2027, 12, 31)).toBe("2028-01-04"); // New Year's Day Saturday: Mon 3 off
    expect(next(2023, 12, 29)).toBe("2024-01-02"); // New Year's Day Monday: nothing extra
    expect(next(2025, 1, 24)).toBe("2025-01-28"); // Australia Day Sunday: Mon 27 off
  });
});

describe("deliveryEstimate", () => {
  it("gives a date range and Christmas days left in early December", () => {
    // Sun 6 Dec (Sydney): earliest Tue 8 Dec, dispatch by Tue 8 Dec, latest 10 business days later = Tue 22 Dec.
    const e = deliveryEstimate(new Date("2026-12-05T21:34:00Z"));
    expect(e.arrives).toBe("Tue, 8 Dec – Tue, 22 Dec");
    expect(e.christmasDaysLeft).toBe(12);
  });

  it("drops the Christmas line after the cutoff and outside December", () => {
    expect(deliveryEstimate(new Date("2026-12-19T01:00:00Z")).christmasDaysLeft).toBeNull();
    expect(deliveryEstimate(new Date("2026-11-20T01:00:00Z")).christmasDaysLeft).toBeNull();
    expect(deliveryEstimate(new Date("2026-12-18T01:00:00Z")).christmasDaysLeft).toBe(0);
  });

  it("words the Christmas line", () => {
    expect(christmasLine(0)).toBe("Last day to order for Christmas delivery.");
    expect(christmasLine(1)).toMatch(/^1 day left/);
  });
});

describe("Christmas banner", () => {
  // 01:00 UTC = 12:00 noon in Sydney (AEDT), so these are the Sydney dates shown.
  const at = (md: string) => christmasBanner(new Date(`2026-${md}T01:00:00Z`));
  it("says order by 18 December up to the cut-off", () => {
    expect(at("11-20")).toMatch(/order by 18 December/);
    expect(at("12-18")).toMatch(/order by 18 December/);
  });
  it("is honest from the 19th to Christmas Eve, then disappears", () => {
    expect(at("12-19")).toMatch(/may not arrive before Christmas/);
    expect(at("12-24")).toMatch(/may not arrive before Christmas/);
    expect(at("12-26")).toBeNull();
    expect(at("10-15")).toBeNull();
  });
});

describe("Top banner announcement", () => {
  const at = (md: string, env: Record<string, string | undefined> = {}) => announcement(new Date(`2026-${md}T01:00:00Z`), env);
  it("follows the Christmas lines, then the evergreen line", () => {
    expect(at("12-18")).toMatch(/order by 18 December/);
    expect(at("12-26")).toBe("Posted within 2 business days from Grafton, NSW");
    expect(at("03-10")).toBe(EVERGREEN_BANNER);
  });
  it("lets ANNOUNCEMENT override or hide it", () => {
    expect(at("12-18", { ANNOUNCEMENT: "Posted within 2 business days from Grafton, NSW" })).toBe(EVERGREEN_BANNER);
    expect(at("12-18", { ANNOUNCEMENT: "Boxing Day sale: 10% off with BOXING10" })).toBe("Boxing Day sale: 10% off with BOXING10");
    expect(at("12-18", { ANNOUNCEMENT: "off" })).toBeNull();
    expect(at("12-18", { ANNOUNCEMENT: "  " })).toMatch(/order by 18 December/);
  });
});
