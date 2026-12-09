import { describe, expect, it } from "vitest";
import { LINK_TTL_MS, accountSecret, normalEmail, readToken, sameEmail, signToken } from "../account";
import { orderStatus } from "../orderLabels";

describe("customer account tokens", () => {
  const secret = "test-secret";
  const now = 1_765_000_000_000;

  it("round-trips a sign-in link and a session", async () => {
    const link = await signToken("jo@example.com", "link", secret, now);
    expect(await readToken(link, "link", secret, now + 60_000)).toBe("jo@example.com");
    const session = await signToken("jo@example.com", "session", secret, now);
    expect(await readToken(session, "session", secret, now + 30 * 86_400_000)).toBe("jo@example.com");
  });

  it("rejects expired, tampered, wrong-purpose and wrong-key tokens", async () => {
    const link = await signToken("jo@example.com", "link", secret, now);
    expect(await readToken(link, "link", secret, now + LINK_TTL_MS + 1)).toBeNull();
    expect(await readToken(link, "session", secret, now)).toBeNull();
    expect(await readToken(link, "link", "other", now)).toBeNull();
    const [body, sig] = link.split(".");
    const forged = btoa(JSON.stringify({ e: "boss@example.com", p: "link", x: now + 1e9 })).replace(/=+$/, "");
    expect(await readToken(`${forged}.${sig}`, "link", secret, now)).toBeNull();
    expect(await readToken(`${body}.${sig}x`, "link", secret, now)).toBeNull();
    expect(await readToken("", "link", secret, now)).toBeNull();
    expect(await readToken("garbage", "link", secret, now)).toBeNull();
  });

  it("normalises emails and compares case-insensitively", () => {
    expect(normalEmail("  Jo@Example.COM ")).toBe("jo@example.com");
    expect(normalEmail("a@b")).toBeNull();
    expect(normalEmail("a@b.com, c@d.com")).toBeNull();
    expect(normalEmail("<a@b.com>")).toBeNull();
    expect(sameEmail("Jo@example.com", "jo@EXAMPLE.com")).toBe(true);
    expect(sameEmail("", "")).toBe(false);
  });

  it("uses ACCOUNT_SECRET, else a key derived from the Sheet token, else nothing", async () => {
    expect(await accountSecret({ ACCOUNT_SECRET: "x" })).toBe("x");
    const derived = await accountSecret({ INVENTORY_TOKEN: "tok" });
    expect(derived).toBeTruthy();
    expect(derived).not.toContain("tok");
    expect(await accountSecret({})).toBeNull();
  });
});

describe("order status for My account", () => {
  const base = { refunded: 0, total: 50, shipped: null, cancelRequested: "" };
  it("walks packing -> cancel requested / shipped -> refunded", () => {
    expect(orderStatus(base).id).toBe("packing");
    expect(orderStatus({ ...base, cancelRequested: "2026-12-09" }).id).toBe("cancel-requested");
    expect(orderStatus({ ...base, shipped: { on: "2026-12-10", tracking: "33X" } })).toEqual({ id: "shipped", label: "Shipped 2026-12-10" });
    expect(orderStatus({ ...base, cancelRequested: "2026-12-09", refunded: 50 }).id).toBe("refunded");
    expect(orderStatus({ ...base, refunded: 10 }).id).toBe("part-refunded");
  });
});
