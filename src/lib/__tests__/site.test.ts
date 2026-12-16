import { afterEach, describe, expect, it, vi } from "vitest";
import { site, stripeKeyMode } from "../site";

afterEach(() => vi.unstubAllEnvs());

describe("stripeKeyMode", () => {
  it("reads the mode from the key prefix", () => {
    expect(stripeKeyMode("sk_live_abc")).toBe("live");
    expect(stripeKeyMode(" rk_live_abc ")).toBe("live");
    expect(stripeKeyMode("sk_test_abc")).toBe("test");
    expect(stripeKeyMode("rk_test_abc")).toBe("test");
    expect(stripeKeyMode("pk_live_abc")).toBe("test");
    expect(stripeKeyMode("")).toBe("");
    expect(stripeKeyMode(undefined)).toBe("");
  });
});

describe("site.checkoutOpen", () => {
  const env = (vars: Record<string, string>) => Object.entries(vars).forEach(([k, v]) => vi.stubEnv(k, v));

  it("stays closed without CHECKOUT_OPEN or a key", () => {
    env({ CHECKOUT_OPEN: "false", STRIPE_SECRET_KEY: "sk_live_x", SITE_LIVE: "true" });
    expect(site.checkoutOpen).toBe(false);
    env({ CHECKOUT_OPEN: "true", STRIPE_SECRET_KEY: "" });
    expect(site.checkoutOpen).toBe(false);
  });

  it("opens on the public site only with a live key", () => {
    env({ CHECKOUT_OPEN: "true", SITE_LIVE: "true", STRIPE_SECRET_KEY: "sk_live_x" });
    expect(site.checkoutOpen).toBe(true);
    env({ STRIPE_SECRET_KEY: "sk_test_x" });
    expect(site.checkoutOpen).toBe(false);
  });

  it("lets a test key through on the public site when CHECKOUT_TEST_ON_LIVE is true", () => {
    env({ CHECKOUT_OPEN: "true", SITE_LIVE: "true", STRIPE_SECRET_KEY: "sk_test_x", CHECKOUT_TEST_ON_LIVE: "true" });
    expect(site.checkoutOpen).toBe(true);
  });

  it("allows a test key on the private preview", () => {
    env({ CHECKOUT_OPEN: "true", SITE_LIVE: "false", STRIPE_SECRET_KEY: "sk_test_x" });
    expect(site.checkoutOpen).toBe(true);
  });
});
