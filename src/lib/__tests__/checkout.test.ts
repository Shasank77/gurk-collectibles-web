import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { afterpayInstalment, freeShippingOver, postsFree, priceCart, shippingPrices, splitFee, stripeFeeShare } from "../checkout";

vi.mock("server-only", () => ({}));
const { toForm, verifyStripeSignature } = await import("../stripe");

const prices = { letter: 3.5, tracked: 11, signature: 16 };
const line = (sku: string, price: number) => ({ sku, name: sku, price });

describe("priceCart", () => {
  it("uses a letter under $20, tracked from $20 and signature from $100", () => {
    expect(priceCart([line("P001", 12)], prices)).toMatchObject({ subtotal: 12, shipping: 3.5, total: 15.5 });
    expect(priceCart([line("P001", 12), line("P002", 8)], prices)).toMatchObject({ subtotal: 20, shipping: 11, total: 31 });
    expect(priceCart([line("S001", 100)], prices)).toMatchObject({ shipping: 16, total: 116 });
  });

  it("never sends sealed product by untracked letter", () => {
    expect(priceCart([{ ...line("S001", 15), tracked: true }], prices)).toMatchObject({ shipping: 11, tier: { id: "tracked" } });
    expect(priceCart([line("P001", 2), { ...line("S001", 15), tracked: true }], prices)).toMatchObject({ shipping: 11 });
    expect(priceCart([{ ...line("S001", 120), tracked: true }], prices)).toMatchObject({ shipping: 16 });
  });

  it("counts each one-off item once and includes GST as total/11", () => {
    const c = priceCart([line("P001", 54), line("P001", 54)], prices);
    expect(c.lines).toHaveLength(1);
    expect(c.total).toBe(65);
    expect(c.gst).toBeCloseTo(5.91, 2);
  });

  it("gives free postage from $199 of items, still using the right tier", () => {
    expect(priceCart([line("S001", 198.99)], prices, 199)).toMatchObject({ shipping: 16, freeShipping: false, total: 214.99 });
    const free = priceCart([line("S001", 150), line("P001", 49)], prices, 199);
    expect(free).toMatchObject({ subtotal: 199, shipping: 0, freeShipping: true, total: 199 });
    expect(free.tier.id).toBe("signature");
    expect(priceCart([line("S001", 500)], prices, 0)).toMatchObject({ shipping: 16, freeShipping: false });
  });

  it("reads the free-postage threshold from env", () => {
    expect(freeShippingOver({})).toBe(199);
    expect(freeShippingOver({ FREE_SHIPPING_OVER: "150" })).toBe(150);
    expect(freeShippingOver({ FREE_SHIPPING_OVER: "0" })).toBe(0);
    expect(freeShippingOver({ FREE_SHIPPING_OVER: "lots" })).toBe(199);
  });

  it("reads postage overrides from env and ignores junk", () => {
    expect(shippingPrices({ SHIP_TRACKED: "12.2", SHIP_LETTER: "abc" })).toEqual({ letter: 3.5, tracked: 12.2, signature: 16 });
  });
});

describe("stripeFeeShare", () => {
  it("splits the fixed 30c across the items", () => {
    expect(stripeFeeShare(100, 1)).toBe(2);
    expect(stripeFeeShare(100, 2)).toBe(1.85);
  });
});

describe("toForm", () => {
  it("flattens nested params the way Stripe expects", () => {
    const f = toForm({ mode: "payment", line_items: [{ quantity: 1, price_data: { unit_amount: 500 } }], tags: ["a"], skip: undefined });
    expect(f.get("mode")).toBe("payment");
    expect(f.get("line_items[0][quantity]")).toBe("1");
    expect(f.get("line_items[0][price_data][unit_amount]")).toBe("500");
    expect(f.get("tags[0]")).toBe("a");
    expect(f.has("skip")).toBe(false);
  });
});

describe("verifyStripeSignature", () => {
  const secret = "whsec_test";
  const payload = '{"id":"evt_1"}';
  const now = 1_700_000_000_000;
  const t = now / 1000;
  const sig = (s = secret, ts = t) => createHmac("sha256", s).update(`${ts}.${payload}`).digest("hex");

  it("accepts a valid signature", async () => {
    expect(await verifyStripeSignature(payload, `t=${t},v1=${sig()}`, secret, now)).toBe(true);
  });
  it("rejects a wrong secret, a stale timestamp or no header", async () => {
    expect(await verifyStripeSignature(payload, `t=${t},v1=${sig("other")}`, secret, now)).toBe(false);
    expect(await verifyStripeSignature(payload, `t=${t - 600},v1=${sig(secret, t - 600)}`, secret, now)).toBe(false);
    expect(await verifyStripeSignature(payload, null, secret, now)).toBe(false);
  });
});

describe("sellsOnSite", () => {
  it("sells everything on the site unless a category is set eBay-only", async () => {
    const { sellsOnSite } = await import("../catalogue");
    const base = { sku: "X", name: "x", set: "", number: "", condition: "", price: 10, images: [], status: "Listed" };
    expect(sellsOnSite({ ...base, type: "Coin" } as never, {})).toBe(true);
    expect(sellsOnSite({ ...base, type: "Pokémon card" } as never, {})).toBe(true);
    expect(sellsOnSite({ ...base, type: "Coin" } as never, { EBAY_ONLY_CATEGORIES: "coins" })).toBe(false);
  });
});

describe("Afterpay and real Stripe fees", () => {
  it("shows a quarter of the price within Afterpay's $1 to $4,000 range", () => {
    expect(afterpayInstalment(250)).toBe(62.5);
    expect(afterpayInstalment(99.99)).toBe(25);
    expect(afterpayInstalment(0.5)).toBeNull();
    expect(afterpayInstalment(4000.01)).toBeNull();
    expect(afterpayInstalment(null)).toBeNull();
  });
  it("splits the order's fee by price and keeps the total exact", () => {
    const shares = splitFee(15.31, [200, 50, 10.01]);
    expect(shares.reduce((a, b) => a + b, 0)).toBeCloseTo(15.31, 2);
    expect(shares[0]).toBeCloseTo(11.78, 2);
    expect(splitFee(1, [])).toEqual([]);
  });
});

describe("promo codes", () => {
  it("are on unless PROMO_CODES is false", async () => {
    const { site } = await import("../site");
    const old = process.env.PROMO_CODES;
    delete process.env.PROMO_CODES;
    expect(site.promoCodes).toBe(true);
    process.env.PROMO_CODES = "false";
    expect(site.promoCodes).toBe(false);
    if (old === undefined) delete process.env.PROMO_CODES;
    else process.env.PROMO_CODES = old;
  });
});

describe("postsFree", () => {
  it("marks items at or over the free postage threshold", () => {
    expect(postsFree(199, 199)).toBe(true);
    expect(postsFree(475, 199)).toBe(true);
    expect(postsFree(198.99, 199)).toBe(false);
  });
  it("is off for unpriced items and when free postage is turned off", () => {
    expect(postsFree(null, 199)).toBe(false);
    expect(postsFree(500, 0)).toBe(false);
  });
});
