import { describe, expect, it } from "vitest";
import { postBy, postByState, shortDay } from "../postBy";

// 10:00 Sydney time (UTC+11 in summer) on a day.
const at = (day: string) => Date.parse(`${day}T10:00:00+11:00`);

describe("postBy", () => {
  it("is 2 business days after the order", () => {
    expect(postBy(at("2026-12-14"))).toBe("2026-12-16"); // Mon -> Wed
    expect(postBy(at("2026-12-17"))).toBe("2026-12-21"); // Thu -> Mon
    expect(postBy(at("2026-12-19"))).toBe("2026-12-22"); // Sat -> Tue
  });
  it("skips Christmas and New Year holidays", () => {
    expect(postBy(at("2026-12-24"))).toBe("2026-12-30"); // Thu -> (Fri 25, 28 holidays) Tue 29, Wed 30
    expect(postBy(at("2026-12-31"))).toBe("2027-01-05");
  });
  it("uses the Sydney day, not UTC", () => expect(postBy(Date.parse("2026-12-14T20:00:00Z"))).toBe("2026-12-17")); // Tue 7am Sydney
  it("says when it's due or late", () => {
    expect(postByState(at("2026-12-14"), "2026-12-15")).toBe("ok");
    expect(postByState(at("2026-12-14"), "2026-12-16")).toBe("due");
    expect(postByState(at("2026-12-14"), "2026-12-17")).toBe("late");
    expect(shortDay("2026-12-16")).toBe("Wed 16 Dec");
  });
});
