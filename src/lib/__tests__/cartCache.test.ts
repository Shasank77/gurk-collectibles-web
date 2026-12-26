import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { browseHref } from "@/lib/browse";
import { cacheKey, pageKey } from "@/lib/edgeCache";
import { forgetInventory, loadInventory } from "@/lib/inventory/source";

const sheet = { updatedAt: "2026-12-17", values: [["SKU", "Name", "Status"]], sales: [] };

describe("recent Sheet reads", () => {
  beforeEach(() => {
    process.env.INVENTORY_SOURCE_URL = "https://script.example/exec";
    process.env.INVENTORY_TOKEN = "t";
    forgetInventory();
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(sheet))));
  });
  afterEach(() => {
    delete process.env.INVENTORY_SOURCE_URL;
    delete process.env.INVENTORY_TOKEN;
    vi.unstubAllGlobals();
  });

  it("reuses a read within maxAgeMs", async () => {
    await loadInventory({ maxAgeMs: 30_000 });
    await loadInventory({ maxAgeMs: 30_000 });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("always reads fresh without maxAgeMs (checkout, admin)", async () => {
    await loadInventory({ maxAgeMs: 30_000 });
    await loadInventory();
    await loadInventory();
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it("reads again after forgetInventory", async () => {
    await loadInventory({ maxAgeMs: 30_000 });
    forgetInventory();
    await loadInventory({ maxAgeMs: 30_000 });
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});

describe("page cache key", () => {
  const key = async (path: string) => (await cacheKey(new Request(`https://gurkcollectibles.com.au${path}`))).url;

  it("ignores tracking and random parameters", async () => {
    expect(await key("/shop?utm_source=ig&fbclid=x")).toBe(await key("/shop"));
    expect(await key("/?nocache=123")).toBe(pageKey("gurkcollectibles.com.au", "/").url);
  });

  it("keeps every filter the shop can put in its address", async () => {
    const all = browseHref("/shop", { q: "a", sort: "saving", min: 1, max: 2, cond: "Mint", lang: "Japanese", set: "151", grade: "PSA 10", sale: true, page: 2 });
    const names = [...new URL(all, "https://x").searchParams.keys()];
    expect(names).toHaveLength(10);
    for (const n of names) expect(await key(`/shop?${n}=1`), n).not.toBe(await key("/shop"));
  });

  it("keeps the shop filters, in a fixed order", async () => {
    expect(await key("/shop?sort=price-asc&q=psa")).toBe(await key("/shop?q=psa&sort=price-asc&utm_campaign=x"));
    expect(await key("/shop?q=psa")).not.toBe(await key("/shop?q=charizard"));
    expect(await key("/shop/graded?page=2")).not.toBe(await key("/shop/graded"));
  });
});
