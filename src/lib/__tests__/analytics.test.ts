import { describe, expect, it, vi } from "vitest";
import { deviceOf, handleTrack, isBot, isProductionHost, parseTrack, skuFromPath, sourceOf, toRow, visitorId } from "../analytics";
import { rangeDays, verdict } from "../analyticsReport";

const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1";

describe("parseTrack", () => {
  it("accepts a page view and keeps a missing referrer missing", () => {
    expect(parseTrack(JSON.stringify({ t: "view", p: "/shop" }))).toEqual({ t: "view", p: "/shop", s: "", r: undefined, q: "" });
    expect(parseTrack(JSON.stringify({ t: "view", p: "/", r: "" }))?.r).toBe("");
  });
  it("rejects junk", () => {
    expect(parseTrack("")).toBeNull();
    expect(parseTrack("{bad")).toBeNull();
    expect(parseTrack(JSON.stringify({ t: "hack", p: "/" }))).toBeNull();
    expect(parseTrack(JSON.stringify({ t: "view", p: "https://evil" }))).toBeNull();
    expect(parseTrack("x".repeat(3000))).toBeNull();
  });
});

describe("helpers", () => {
  it("finds the SKU in a product URL", () => {
    expect(skuFromPath("/product/charizard-ex-obsidian-flames-125-p095")).toBe("P095");
    expect(skuFromPath("/product/surging-sparks-booster-box-s003-2")).toBe("S003");
    expect(skuFromPath("/product/machoke-base-expansion-042-p003?x=1")).toBe("P003");
    expect(skuFromPath("/shop")).toBe("");
  });
  it("names the source of a visit", () => {
    expect(sourceOf("https://www.google.com/", "/", "gurkcollectibles.com.au")).toBe("Google");
    expect(sourceOf("https://l.instagram.com/", "/", "gurkcollectibles.com.au")).toBe("Instagram");
    expect(sourceOf("https://www.ebay.com.au/itm/1", "/", "gurkcollectibles.com.au")).toBe("eBay");
    expect(sourceOf("", "/", "gurkcollectibles.com.au")).toBe("Direct");
    expect(sourceOf("https://gurkcollectibles.com.au/shop", "/", "gurkcollectibles.com.au")).toBe("");
    expect(sourceOf("https://google.com", "/?utm_source=Packing%20Slip", "gurkcollectibles.com.au")).toBe("packing slip");
    expect(sourceOf("https://pokebeach.com/x", "/", "gurkcollectibles.com.au")).toBe("pokebeach.com");
  });
  it("spots bots and devices", () => {
    expect(isBot("Googlebot/2.1")).toBe(true);
    expect(isBot("")).toBe(true);
    expect(isBot(UA)).toBe(false);
    expect(deviceOf(UA)).toBe("phone");
    expect(deviceOf("Mozilla/5.0 (iPad; CPU OS 18_0)")).toBe("tablet");
    expect(deviceOf("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe("desktop");
  });
  it("visitor ids change by day and never contain the IP", async () => {
    const a = await visitorId("salt", "2026-12-20", "1.2.3.4", UA);
    const b = await visitorId("salt", "2026-12-21", "1.2.3.4", UA);
    expect(a).toMatch(/^[0-9a-f]{16}$/);
    expect(a).not.toBe(b);
    expect(await visitorId("salt", "2026-12-20", "1.2.3.4", UA)).toBe(a);
  });
  it("only counts the real site", () => {
    expect(isProductionHost("https://gurkcollectibles.com.au/api/track", "https://gurkcollectibles.com.au")).toBe(true);
    expect(isProductionHost("https://x-gurk-collectibles-web.ghimiresha.workers.dev/api/track", "https://gurkcollectibles.com.au")).toBe(false);
    expect(isProductionHost("http://localhost/api/track", undefined)).toBe(true);
  });
});

describe("toRow", () => {
  const ctx = { ip: "1.2.3.4", ua: UA, country: "AU", host: "gurkcollectibles.com.au", salt: "s", now: new Date("2026-12-20T03:00:00Z") };
  it("records a product view with its SKU, Sydney day and source", async () => {
    const r = await toRow({ t: "view", p: "/product/pikachu-p010?utm_source=ig", r: "" }, ctx);
    expect(r).toMatchObject({ day: "2026-12-20", type: "view", path: "/product/pikachu-p010", sku: "P010", source: "ig", device: "phone", country: "AU" });
  });
  it("internal page changes have no source; cart adds use the base SKU", async () => {
    expect((await toRow({ t: "view", p: "/shop" }, ctx)).source).toBe("");
    expect((await toRow({ t: "cart_add", p: "/product/x-s003", s: "s003-2" }, ctx)).sku).toBe("S003");
  });
  it("uses the Sydney date late in the UTC day", async () => {
    expect((await toRow({ t: "view", p: "/" }, { ...ctx, now: new Date("2026-12-20T14:00:00Z") })).day).toBe("2026-12-21");
  });
});

describe("handleTrack", () => {
  function fakeDb() {
    const calls: unknown[][] = [];
    const db = {
      prepare: (sql: string) => ({
        bind: (...v: unknown[]) => ({
          run: async () => {
            calls.push([sql, ...v]);
          },
          all: async () => ({ results: [] }),
        }),
      }),
    };
    return { db, calls };
  }
  const req = (body: unknown, ua = UA, url = "https://gurkcollectibles.com.au/api/track") =>
    new Request(url, { method: "POST", body: JSON.stringify(body), headers: { "user-agent": ua, "cf-connecting-ip": "1.2.3.4" } });

  it("writes one row and answers 204", async () => {
    const { db, calls } = fakeDb();
    const waits: Promise<unknown>[] = [];
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    const res = await handleTrack(req({ t: "save", p: "/product/x-p001", s: "P001" }), { ANALYTICS: db, SITE_URL: "https://gurkcollectibles.com.au" }, (p) => waits.push(p));
    await Promise.all(waits);
    expect(res.status).toBe(204);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain("save");
    expect(calls[0]).not.toContain("1.2.3.4");
  });
  it("ignores bots, admin pages, previews and missing databases", async () => {
    const { db, calls } = fakeDb();
    const w = () => undefined;
    const env = { ANALYTICS: db, SITE_URL: "https://gurkcollectibles.com.au" };
    await handleTrack(req({ t: "view", p: "/" }, "Googlebot"), env, w);
    await handleTrack(req({ t: "view", p: "/admin" }), env, w);
    await handleTrack(req({ t: "view", p: "/" }, UA, "https://b-gurk.workers.dev/api/track"), env, w);
    expect((await handleTrack(req({ t: "view", p: "/" }), {}, w)).status).toBe(204);
    expect(calls).toHaveLength(0);
  });
});

describe("report helpers", () => {
  it("lists the days in a range", () => {
    expect(rangeDays("2026-12-20", 3)).toEqual(["2026-12-18", "2026-12-19", "2026-12-20"]);
    expect(rangeDays("2027-01-01", 2)).toEqual(["2026-12-31", "2027-01-01"]);
  });
  const f = (addedToCart: number, startedCheckout = 0) => ({ viewedProduct: 0, saved: 0, addedToCart, startedCheckout });
  it("says traffic when there are few visits", () => {
    expect(verdict({ visits: 0, days: 30, funnel: f(0) }, 0).kind).toBe("no-data");
    const v = verdict({ visits: 60, days: 30, funnel: f(1) }, 0);
    expect(v.kind).toBe("traffic");
    expect(v.detail).toContain("one sale every 25 days");
  });
  it("says products when plenty visit but few add to cart", () => {
    expect(verdict({ visits: 600, days: 30, funnel: f(5) }, 0).kind).toBe("products");
  });
  it("says checkout when carts are filled but not paid", () => {
    expect(verdict({ visits: 600, days: 30, funnel: f(40, 3) }, 0).kind).toBe("checkout");
    expect(verdict({ visits: 600, days: 30, funnel: f(40, 20) }, 4).kind).toBe("healthy");
  });
});
