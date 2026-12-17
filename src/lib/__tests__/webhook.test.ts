import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const completeOrder = vi.fn();
const releaseOrder = vi.fn();
vi.mock("@/lib/orders", () => ({ completeOrder: (...a: unknown[]) => completeOrder(...a), releaseOrder: (...a: unknown[]) => releaseOrder(...a) }));
vi.mock("@/lib/stripe", () => ({ verifyStripeSignature: async () => true }));

import { POST } from "@/app/api/stripe/webhook/route";

const send = (type: string, livemode?: boolean) =>
  POST(
    new Request("https://gurkcollectibles.com.au/api/stripe/webhook", {
      method: "POST",
      headers: { "stripe-signature": "t=1,v1=x" },
      body: JSON.stringify({ type, livemode, data: { object: { id: "cs_1", metadata: { skus: "P001", prev: "Listed" } } } }),
    }),
  );

describe("Stripe webhook", () => {
  beforeEach(() => {
    completeOrder.mockReset();
    releaseOrder.mockReset();
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_x";
    process.env.STRIPE_SECRET_KEY = "rk_live_x";
  });

  it("marks a live payment sold", async () => {
    expect((await send("checkout.session.completed", true)).status).toBe(200);
    expect(completeOrder).toHaveBeenCalledWith("cs_1");
  });

  it("ignores a test-mode event on the live site", async () => {
    const res = await send("checkout.session.completed", false);
    expect(res.status).toBe(200);
    expect(completeOrder).not.toHaveBeenCalled();
  });

  it("ignores a live event on a test site", async () => {
    process.env.STRIPE_SECRET_KEY = "sk_test_x";
    await send("checkout.session.completed", true);
    expect(completeOrder).not.toHaveBeenCalled();
  });

  it("puts items back on sale when a delayed payment fails", async () => {
    await send("checkout.session.async_payment_failed", true);
    expect(releaseOrder).toHaveBeenCalledWith(expect.objectContaining({ id: "cs_1" }));
  });

  it("asks Stripe to retry when the Sheet write fails", async () => {
    completeOrder.mockRejectedValue(new Error("busy"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await send("checkout.session.completed", true)).status).toBe(500);
  });
});
