import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { createAudSession } = await import("../orders");

type Call = { method: string; path: string; params: Record<string, unknown> };

describe("AUD-only checkout", () => {
  it("turns Stripe's currency conversion off on every session", async () => {
    const calls: Call[] = [];
    const create = (async (method: string, path: string, params: Record<string, unknown>) => {
      calls.push({ method, path, params });
      return { id: "cs_1", url: "https://checkout.stripe.com/x" };
    }) as never;
    const s = await createAudSession({ currency: "aud", mode: "payment" }, create);
    expect(s.id).toBe("cs_1");
    expect(calls).toHaveLength(1);
    expect(calls[0].params).toMatchObject({ currency: "aud", mode: "payment", adaptive_pricing: { enabled: false } });
  });
  it("tries again without the setting on an older Stripe API version, and passes other errors on", async () => {
    const calls: Call[] = [];
    const create = (async (method: string, path: string, params: Record<string, unknown>) => {
      calls.push({ method, path, params });
      if ("adaptive_pricing" in params) throw new Error("Stripe: Received unknown parameter: adaptive_pricing");
      return { id: "cs_2", url: "https://checkout.stripe.com/y" };
    }) as never;
    expect((await createAudSession({ currency: "aud" }, create)).id).toBe("cs_2");
    expect(calls.map((c) => "adaptive_pricing" in c.params)).toEqual([true, false]);

    const broken = (async () => {
      throw new Error("Stripe: Your card was declined");
    }) as never;
    await expect(createAudSession({ currency: "aud" }, broken)).rejects.toThrow("declined");
  });
});
