import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

type Body = { action: string; skus?: string[]; items?: { sku: string; status: string }[]; sku?: string; status?: string };
const calls: { kind: string; body?: Body; path?: string; flag?: string }[] = [];
let sheet: (b: Body) => Record<string, unknown> = () => ({ ok: true });
let session: Record<string, unknown> | null = null;
let expire: () => Record<string, unknown> = () => ({});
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
  stripe: vi.fn(async (m: string, path: string, params?: { metadata?: Record<string, string> }) => {
    calls.push({ kind: "stripe", path: m === "GET" ? `GET ${path}` : path, ...(params?.metadata?.released !== undefined && { flag: params.metadata.released }) });
    if (m === "GET" && session) return session;
    if (path.endsWith("/expire")) return expire();
    if (path === "checkout/sessions") return stripeCreate();
    return {};
  }),
  isTestMode: () => false,
}));

const { startCheckout, releaseOrder, quoteCart } = await import("../orders");
const { loadInventory } = await import("../inventory/source");
const { isPublic, sellsOnSite, toProduct } = await import("../catalogue");

/** Two SKUs the bundled sample sells on the site. */
async function sellable(n = 2) {
  const { rows } = await loadInventory();
  return rows.filter((r) => isPublic(r) && sellsOnSite(toProduct(r)) && (toProduct(r).price ?? 0) > 0).slice(0, n).map((r) => r.sku);
}

beforeEach(() => {
  calls.length = 0;
  session = null;
  expire = () => ({});
  sheet = () => ({ ok: true });
  stripeCreate = () => ({ id: "cs_1", url: "https://checkout.stripe.com/c" });
});

describe("checkout holds", () => {
  it("reserves every item before it makes the Stripe session", async () => {
    const skus = await sellable();
    sheet = (b) => (b.action === "reserve" ? { ok: true, prev: Object.fromEntries(b.skus!.map((s) => [s.toUpperCase(), "Listed"])) } : { ok: true });
    const out = await startCheckout(skus);
    expect(out).toMatchObject({ url: "https://checkout.stripe.com/c", id: "cs_1" });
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
    expect(out).toMatchObject({ url: "https://checkout.stripe.com/c", id: "cs_1" });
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

describe("coming back from the payment page", () => {
  const steps = () => calls.map((c) => c.body?.action ?? (c.flag !== undefined ? `flag:${c.flag}` : c.path));
  const open = (skus: string[]) => ({ id: "cs_test_old", status: "open", url: "https://checkout.stripe.com/old", metadata: { skus: skus.join(","), prev: skus.map(() => "Listed").join("|") } });

  it("goes back to the same page when the cart hasn't changed", async () => {
    const skus = await sellable();
    session = open(skus);
    expect(await startCheckout([...skus].reverse(), null, "cs_test_old")).toMatchObject({ url: "https://checkout.stripe.com/old", id: "cs_test_old" });
    expect(steps()).toEqual(["GET checkout/sessions/cs_test_old"]);
  });

  it("closes the old page and frees its items when the cart changed", async () => {
    const skus = await sellable();
    session = open([skus[0]]);
    expect(await startCheckout(skus, null, "cs_test_old")).toMatchObject({ id: "cs_1" });
    expect(steps()).toEqual(["GET checkout/sessions/cs_test_old", "flag:1", "checkout/sessions/cs_test_old/expire", "release", "reserve", "checkout/sessions"]);
  });

  it("never frees items when Stripe won't close the page (just paid)", async () => {
    const skus = await sellable();
    session = open([skus[0]]);
    expire = () => {
      throw new Error("Stripe: not open");
    };
    await expect(startCheckout(skus, null, "cs_test_old")).rejects.toThrow("not open");
    expect(steps()).toEqual(["GET checkout/sessions/cs_test_old", "flag:1", "checkout/sessions/cs_test_old/expire", "flag:"]);
  });

  it("doesn't release twice when Stripe reports the page we closed", async () => {
    await releaseOrder({ id: "cs_9", metadata: { skus: "P1", prev: "Listed", released: "1" } });
    expect(calls).toHaveLength(0);
  });

  it("ignores ids that aren't Stripe sessions", async () => {
    const skus = await sellable(1);
    await startCheckout(skus, null, "../payment_intents/pi_1");
    expect(steps()).toEqual(["reserve", "checkout/sessions"]);
  });
});

describe("cart quote", () => {
  it("counts a Reserved item only for the buyer holding it", async () => {
    const { rows } = await loadInventory();
    const [sku] = await sellable(1);
    const row = rows.find((r) => r.sku === sku)!;
    const source = await import("../inventory/source");
    const spy = vi.spyOn(source, "loadInventory").mockResolvedValue({ rows: [{ ...row, status: "Reserved" }], sales: [], updatedAt: "", source: "sample" });
    expect((await quoteCart([sku], { held: [sku] })).lines).toHaveLength(1);
    const other = await quoteCart([sku]);
    expect(other.lines).toHaveLength(0);
    expect(other.gone[0]).toMatchObject({ sku: sku.toUpperCase(), slug: "" });
    spy.mockResolvedValue({ rows: [{ ...row, status: "Keep (PC)" }], sales: [], updatedAt: "", source: "sample" });
    expect((await quoteCart([sku], { held: [sku] })).gone).toEqual([]);
    spy.mockRestore();
  });

  it("puts items past the 20-item limit aside instead of dropping them", async () => {
    const skus = Array.from({ length: 23 }, (_, i) => `X${100 + i}`);
    const q = await quoteCart(skus);
    expect(q.unavailable).toEqual(skus.slice(0, 20));
    expect(q.later).toEqual(skus.slice(20));
  });
});
