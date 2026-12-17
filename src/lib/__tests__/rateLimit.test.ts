import { describe, expect, it } from "vitest";
import { overLimit, ruleFor, type Limiter } from "../rateLimit";

const req = (method: string, path: string, ip = "203.0.113.7") =>
  new Request(`https://gurkcollectibles.com.au${path}`, { method, headers: ip ? { "cf-connecting-ip": ip } : {} });

function counter(max: number): Limiter & { keys: string[] } {
  const seen: Record<string, number> = {};
  const keys: string[] = [];
  return {
    keys,
    async limit({ key }) {
      keys.push(key);
      seen[key] = (seen[key] ?? 0) + 1;
      return { success: seen[key] <= max };
    },
  };
}

describe("rate limits", () => {
  it("covers checkout, the sign-in and sell forms, and the Sheet-reading APIs only", () => {
    expect(ruleFor("POST", "/api/checkout")?.binding).toBe("RL_CHECKOUT");
    expect(ruleFor("POST", "/account")?.binding).toBe("RL_FORMS");
    expect(ruleFor("POST", "/account/verify")?.binding).toBe("RL_FORMS");
    expect(ruleFor("POST", "/we-buy")?.binding).toBe("RL_FORMS");
    expect(ruleFor("GET", "/api/cart")?.binding).toBe("RL_API");
    expect(ruleFor("GET", "/api/search")?.binding).toBe("RL_API");
    expect(ruleFor("GET", "/account")).toBeNull();
    expect(ruleFor("GET", "/shop")).toBeNull();
    expect(ruleFor("POST", "/api/stripe/webhook")).toBeNull();
    expect(ruleFor("POST", "/admin/items")).toBeNull();
  });

  it("answers 429 once a visitor goes over, per IP", async () => {
    const RL_CHECKOUT = counter(3);
    for (let i = 0; i < 3; i++) expect(await overLimit(req("POST", "/api/checkout"), { RL_CHECKOUT })).toBeNull();
    const res = await overLimit(req("POST", "/api/checkout"), { RL_CHECKOUT });
    expect(res?.status).toBe(429);
    expect(await res?.json()).toMatchObject({ error: expect.stringMatching(/wait a minute/) });
    expect(await overLimit(req("POST", "/api/checkout", "198.51.100.1"), { RL_CHECKOUT })).toBeNull();
    expect(RL_CHECKOUT.keys[0]).toBe("checkout:203.0.113.7");
  });

  it("never blocks without the binding, without an IP, or when the limiter fails", async () => {
    expect(await overLimit(req("POST", "/api/checkout"), {})).toBeNull();
    expect(await overLimit(req("POST", "/api/checkout", ""), { RL_CHECKOUT: counter(0) })).toBeNull();
    const broken: Limiter = { limit: async () => Promise.reject(new Error("down")) };
    expect(await overLimit(req("POST", "/api/checkout"), { RL_CHECKOUT: broken })).toBeNull();
  });
});
