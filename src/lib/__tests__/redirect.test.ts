import { describe, expect, it } from "vitest";
import { canonicalRedirect } from "../../middleware";

const SITE = "https://gurkcollectibles.com.au";

describe("canonicalRedirect", () => {
  it("sends www and the old workers.dev address to the domain, keeping the path", () => {
    expect(canonicalRedirect("www.gurkcollectibles.com.au", "/shop?x=1", SITE)).toBe(`${SITE}/shop?x=1`);
    expect(canonicalRedirect("gurk-collectibles-web.ghimiresha.workers.dev", "/", SITE)).toBe(`${SITE}/`);
  });
  it("leaves the domain, previews, the webhook and an unset SITE_URL alone", () => {
    expect(canonicalRedirect("gurkcollectibles.com.au", "/", SITE)).toBeNull();
    expect(canonicalRedirect("afterpay-gurk-collectibles-web.ghimiresha.workers.dev", "/", SITE)).toBeNull();
    expect(canonicalRedirect("gurk-collectibles-web.ghimiresha.workers.dev", "/api/stripe/webhook", SITE)).toBeNull();
    expect(canonicalRedirect("www.gurkcollectibles.com.au", "/", undefined)).toBeNull();
    expect(canonicalRedirect("gurk-collectibles-web.ghimiresha.workers.dev", "/", "https://gurk-collectibles-web.ghimiresha.workers.dev")).toBeNull();
  });
});
