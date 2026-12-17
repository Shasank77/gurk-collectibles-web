import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

type Body = { action: string; skus?: string[]; items?: { sku: string; status: string }[]; sku?: string; status?: string };
const calls: { kind: string; body?: Body; path?: string }[] = [];
let sheet: (b: Body) => Record<string, unknown> = () => ({ ok: true });
let stripeCreate: () => Record<string, unknown> = () => ({ id: "cs_1", url: "https://checkout.stripe.com/c" });

vi.mock("@/lib/inventory/write", () => ({
  writeSheet: vi.fn(async (b: Body) => {
    calls.push({ kind: "sheet", body: b });
    const out = sheet(b);
    if (typeof out.error === "string") throw new Error(out.error);
    return { sku: b.sku ?? "", ...out };
  }),
}));
vi.mock("@/lib/stripe", () => ({
  stripe: vi.fn(async (_m: string, path: string) => {
    calls.push({ kind: "stripe", path });
    if (path === "checkout/sessions") return stripeCreate();
    return {};
  }),
  isTestMode: () => false,
}));

const { startCheckout, releaseOrder } = await import("../orders");
const { loadInventory } = await import("../inventory/source");
const { isPublic, sellsOnSite, toProduct } = await import("../catalogue");

/** Two SKUs the bundled sample sells on the site. */
async function sellable(n = 2) {
  const { rows } = await loadInventory();
  return rows.filter((r) => isPublic(r) && sellsOnSite(toProduct(r)) && (toProduct(r).price ?? 0) > 0).slice(0, n).map((r) => r.sku);
}

beforeEach(() => {
  calls.length = 0;
  sheet = () => ({ ok: true });
  stripeCreate = () => ({ id: "cs_1", url: "https://checkout.stripe.com/c" });
});

describe("checkout holds", () => {
  it("reserves every item before it makes the Stripe session", async () => {
    const skus = await sellable();
    sheet = (b) => (b.action === "reserve" ? { ok: true, prev: Object.fromEntries(b.skus!.map((s) => [s.toUpperCase(), "Listed"])) } : { ok: true });
    const out = await startCheckout(skus);
    expect(out).toEqual({ url: "https://checkout.stripe.com/c" });
    expect(calls.map((c) => c.body?.action ?? c.path)).toEqual(["reserve", "checkout/sessions"]);
    expect(calls[0].body?.skus).toEqual(skus);
  });

  it("stops before payment when another buyer holds an item", async () => {
    const skus = await sellable();
    sheet = (b) => (b.action === "reserve" ? { ok: false, taken: [skus[1].toUpperCase()] } : { ok: true });
    const out = await startCheckout(skus);
    expect(out).toMatchObject({ unavailable: [skus[1]] });
    expect(calls.some((c) => c.kind === "stripe")).toBe(false);
  });

  it("puts the items back when Stripe fails", async () => {
    const skus = await sellable();
    stripeCreate = () => {
      throw new Error("Stripe: down");
    };
    await expect(startCheckout(skus)).rejects.toThrow("down");
    const release = calls.find((c) => c.body?.action === "release");
    expect(release?.body?.items?.map((i) => i.sku)).toEqual(skus);
  });

  it("keeps working with the older Apps Script (reserves after the session, as before)", async () => {
    const skus = await sellable(1);
    sheet = (b) => (b.action === "reserve" ? { error: "Unknown action" } : { ok: true });
    const out = await startCheckout(skus);
    expect(out).toEqual({ url: "https://checkout.stripe.com/c" });
    expect(calls.map((c) => c.body?.action ?? c.path)).toEqual(["reserve", "checkout/sessions", "update"]);
    expect(calls[2].body).toMatchObject({ sku: skus[0], status: "Reserved" });
  });
});

describe("releasing an expired checkout", () => {
  it("asks the Sheet to release only rows still Reserved, with their earlier status", async () => {
    await releaseOrder({ id: "cs_9", metadata: { skus: "P1,S2", prev: "Listed|In stock" } });
    expect(calls).toHaveLength(1);
    expect(calls[0].body).toEqual({ action: "release", items: [{ sku: "P1", status: "Listed" }, { sku: "S2", status: "In stock" }] });
  });

  it("falls back to plain updates on the older Apps Script", async () => {
    sheet = (b) => (b.action === "release" ? { error: "Unknown action" } : { ok: true });
    await releaseOrder({ id: "cs_9", metadata: { skus: "P1", prev: "Listed" } });
    expect(calls.map((c) => c.body)).toEqual([
      { action: "release", items: [{ sku: "P1", status: "Listed" }] },
      { action: "update", sku: "P1", status: "Listed" },
    ]);
  });
});
