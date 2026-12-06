import { describe, expect, it } from "vitest";
import { MYPOST_HEADER, auPhone, mypostCsv, orderRef, parseSender, toOrder, type StripeSession } from "../orderLabels";

const session = (over: Partial<StripeSession> = {}): StripeSession => ({
  id: "cs_test_a1b2c3d4e5f6g7h8",
  created: 1765000000,
  livemode: false,
  payment_status: "paid",
  amount_total: 28298,
  customer_details: { name: "Sam Buyer", email: "sam@example.com", phone: "+61412345678" },
  collected_information: {
    shipping_details: { name: "Sam Buyer", address: { line1: "1 Test St", line2: "Unit 2", city: "Grafton", state: "nsw", postal_code: "2460" } },
  },
  shipping_cost: { amount_total: 1600 },
  line_items: {
    data: [
      { description: "Phantasmal Flames ETB", amount_total: 26698, price: { product: { metadata: { sku: "S013" } } } },
    ],
  },
  payment_intent: { id: "pi_1", metadata: {} },
  ...over,
});

describe("orders", () => {
  it("turns a paid Stripe session into an order", () => {
    const o = toOrder(session());
    expect(o).toMatchObject({
      ref: "GC-G7H8".replace("GC-G7H8", orderRef("cs_test_a1b2c3d4e5f6g7h8")),
      test: true,
      name: "Sam Buyer",
      address: { line1: "1 Test St", line2: "Unit 2", suburb: "Grafton", state: "NSW", postcode: "2460" },
      items: [{ sku: "S013", name: "Phantasmal Flames ETB", price: 266.98 }],
      shippingPaid: 16,
      total: 282.98,
      highValue: true,
      paymentIntent: "pi_1",
      shipped: null,
    });
    expect(o.tier.id).toBe("signature");
    expect(orderRef("cs_test_a1b2c3d4e5f6g7h8")).toBe("GC-E5F6G7H8");
  });

  it("reads shipped state from the PaymentIntent metadata", () => {
    const o = toOrder(session({ payment_intent: { id: "pi_1", metadata: { gurk_shipped: "2026-12-07", gurk_tracking: "33ABC" } } }));
    expect(o.shipped).toEqual({ on: "2026-12-07", tracking: "33ABC" });
  });

  it("parses SENDER_ADDRESS and phones", () => {
    expect(parseSender("Gurk Collectibles | 1 Main St | Grafton | nsw | 2460 | 0400 000 000")).toMatchObject({ state: "NSW", phone: "0400000000" });
    expect(parseSender("Gurk | 1 Main St | Grafton")).toBeNull();
    expect(auPhone("+61 412 345 678")).toBe("0412345678");
  });

  it("MyPost CSV: parcels only, signature and extra cover on high value, commas quoted", () => {
    const sender = parseSender("Gurk Collectibles | 1 Main St | Grafton | NSW | 2460")!;
    const letter = toOrder(session({ id: "cs_test_letter0001", line_items: { data: [{ description: "Card", amount_total: 999 }] } }));
    const big = toOrder(session({ customer_details: { name: "Lee, Jo", email: "", phone: "" } }));
    const lines = mypostCsv([letter, big], sender, { packaging: "AP_SATCHEL_S", weightKg: 0.5 }).trim().split("\r\n");
    expect(lines).toHaveLength(2);
    expect(lines[0]).toBe(MYPOST_HEADER.join(","));
    const cols = lines[1].split(",");
    expect(lines[1]).toContain("AP_SATCHEL_S,PP");
    expect(cols.slice(-3)).toEqual(["YES", "267", big.ref]);
  });
});

describe("gift orders", () => {
  it("reads the gift choice and note from Stripe custom fields", async () => {
    const { giftOf, GIFT_FIELDS } = await import("../orderLabels");
    expect(GIFT_FIELDS.length).toBeLessThanOrEqual(3);
    expect(giftOf({})).toEqual({ isGift: false, note: "" });
    expect(giftOf({ custom_fields: [{ key: "gift", dropdown: { value: "yes" } }, { key: "giftnote", text: { value: null } }] })).toEqual({ isGift: true, note: "" });
    expect(giftOf({ custom_fields: [{ key: "gift", dropdown: { value: "no" } }, { key: "giftnote", text: { value: " Merry Xmas Sam! " } }] })).toEqual({ isGift: true, note: "Merry Xmas Sam!" });
    expect(toOrder(session()).gift.isGift).toBe(false);
  });
});
