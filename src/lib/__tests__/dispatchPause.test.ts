import { describe, expect, it } from "vitest";
import { christmasBanner, deliveryEstimate, dispatchPause } from "@/lib/delivery";

// 01:00 UTC = noon in Sydney (AEDT), so these are the Sydney dates.
const at = (ymd: string) => new Date(`${ymd}T01:00:00Z`);
const pause = dispatchPause("2026-12-24 to 2027-01-05");

describe("dispatchPause", () => {
  it("reads two ISO dates with anything between them", () => {
    expect(pause?.from.toISOString().slice(0, 10)).toBe("2026-12-24");
    expect(pause?.to.toISOString().slice(0, 10)).toBe("2027-01-05");
    expect(dispatchPause("2026-12-24..2027-01-05")?.to.toISOString().slice(0, 10)).toBe("2027-01-05");
  });

  it("ignores empty, malformed or backwards values", () => {
    expect(dispatchPause(undefined)).toBeNull();
    expect(dispatchPause("")).toBeNull();
    expect(dispatchPause("24/12 to 5/1")).toBeNull();
    expect(dispatchPause("2027-01-05 to 2026-12-24")).toBeNull();
  });
});

describe("deliveryEstimate with a break", () => {
  it("during the break, counts from the business day after it", () => {
    // Posting resumes Wed 6 Jan: earliest Thu 7 Jan, dispatch by Thu 7 Jan, latest 10 business days later.
    const e = deliveryEstimate(at("2026-12-28"), pause);
    expect(e.arrives).toBe("Thu, 7 Jan – Thu, 21 Jan");
    expect(e.christmasDaysLeft).toBeNull();
  });

  it("just before the break, the dispatch window skips it", () => {
    // Wed 23 Dec: could go out the 23rd or 24th, but at the latest it's posted Thu 7 Jan.
    expect(deliveryEstimate(at("2026-12-23"), pause).arrives).toBe("Mon, 28 Dec – Thu, 21 Jan");
  });

  it("changes nothing without a break", () => {
    expect(deliveryEstimate(at("2026-12-28"), null).arrives).not.toContain("21 Jan");
  });
});

describe("banner with a break", () => {
  it("says when posting resumes during the break", () => {
    expect(christmasBanner(at("2026-12-28"), pause)).toBe("We're on a short holiday break. Orders placed now are posted from Wed, 6 Jan.");
  });

  it("warns up to two weeks ahead, next to the Christmas line", () => {
    const b = christmasBanner(at("2026-12-17"), pause);
    expect(b).toMatch(/^Christmas: order by 18 December/);
    expect(b).toContain("Holiday break Thu, 24 Dec to Tue, 5 Jan: orders then are posted from Wed, 6 Jan.");
    expect(christmasBanner(at("2026-12-01"), pause)).not.toContain("Holiday break");
  });

  it("goes back to normal after the break", () => {
    expect(christmasBanner(at("2027-01-06"), pause)).toBeNull();
  });
});
