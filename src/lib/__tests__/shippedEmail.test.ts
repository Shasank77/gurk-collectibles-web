import { afterEach, describe, expect, it } from "vitest";
import { shippedEmail, shippedEmailOn, shouldMail } from "../shippedEmail";

const order = { ref: "GC-1A2B3C4D", name: "Jo Citizen", items: [{ sku: "S001", name: "Surging Sparks <Booster> Box", price: 449 }] };

describe("shipped email", () => {
  afterEach(() => {
    delete process.env.SHIPPED_EMAIL;
  });

  it("is on unless switched off", () => {
    expect(shippedEmailOn()).toBe(true);
    process.env.SHIPPED_EMAIL = "off";
    expect(shippedEmailOn()).toBe(false);
    process.env.SHIPPED_EMAIL = "false";
    expect(shippedEmailOn()).toBe(false);
  });

  it("sends once per tracking number, and needs a real address", () => {
    expect(shouldMail("jo@example.com", "ABC123", undefined)).toBe(true);
    expect(shouldMail("jo@example.com", "ABC123", "ABC123")).toBe(false);
    expect(shouldMail("jo@example.com", "XYZ999", "ABC123")).toBe(true);
    expect(shouldMail("jo@example.com", "", "-")).toBe(false);
    expect(shouldMail("", "ABC123", undefined)).toBe(false);
    expect(shouldMail("a@b.com, c@d.com", "ABC123", undefined)).toBe(false);
  });

  it("has the tracking link, first name and escaped item names", () => {
    const m = shippedEmail(order, "ABC123");
    expect(m.subject).toContain("GC-1A2B3C4D");
    expect(m.text).toContain("Hi Jo,");
    expect(m.text).toContain("https://auspost.com.au/mypost/track/details/ABC123");
    expect(m.html).toContain("Surging Sparks &lt;Booster&gt; Box");
    expect(m.html).not.toContain("<Booster>");
  });

  it("says a letter has no tracking", () => {
    const m = shippedEmail({ ...order, name: "" }, "");
    expect(m.text).toContain("Hi,");
    expect(m.text).toContain("no tracking");
    expect(m.text).not.toContain("auspost.com.au");
  });
});
