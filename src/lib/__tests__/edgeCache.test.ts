import { describe, expect, it } from "vitest";
import { cacheKey, FRESH_SECONDS, isCacheable, pageKey, servePage } from "@/lib/edgeCache";

const req = (path: string, init?: RequestInit) => new Request(`https://gurkcollectibles.com.au${path}`, init);

class MemCache {
  store = new Map<string, Response>();
  async match(k: Request) {
    const r = this.store.get(k.url);
    return r?.clone();
  }
  async put(k: Request, r: Response) {
    this.store.set(k.url, new Response(await r.arrayBuffer(), { status: r.status, headers: r.headers }));
  }
  async delete(k: Request) {
    return this.store.delete(k.url);
  }
}

const ctx = () => {
  const tasks: Promise<unknown>[] = [];
  return { tasks, waitUntil: (p: Promise<unknown>) => void tasks.push(p) };
};

describe("isCacheable", () => {
  it("caches public pages only", () => {
    expect(isCacheable(req("/"), true)).toBe(true);
    expect(isCacheable(req("/shop?q=psa"), true)).toBe(true);
    expect(isCacheable(req("/product/x"), true)).toBe(true);
    for (const p of ["/admin", "/admin/items", "/api/cart", "/cart", "/order/success", "/img/abc"]) {
      expect(isCacheable(req(p), true)).toBe(false);
    }
    expect(isCacheable(req("/", { method: "POST" }), true)).toBe(false);
    expect(isCacheable(req("/", { headers: { authorization: "Basic x" } }), true)).toBe(false);
    expect(isCacheable(req("/we-buy", { headers: { "next-action": "abc" } }), true)).toBe(false);
    expect(isCacheable(req("/"), false)).toBe(false);
  });
});

describe("cacheKey", () => {
  it("separates HTML from navigation data", async () => {
    const html = await cacheKey(req("/shop"));
    const rsc = await cacheKey(req("/shop", { headers: { rsc: "1", "next-router-state-tree": "a" } }));
    const rsc2 = await cacheKey(req("/shop", { headers: { rsc: "1", "next-router-state-tree": "b" } }));
    expect(html.url).toBe(pageKey("gurkcollectibles.com.au", "/shop").url);
    expect(new Set([html.url, rsc.url, rsc2.url]).size).toBe(3);
  });
});

describe("servePage", () => {
  it("renders once, then serves from cache, then refreshes stale copies in the background", async () => {
    const cache = new MemCache() as unknown as Cache;
    let renders = 0;
    const render = async () => new Response(`page ${++renders}`, { headers: { "Cache-Control": "private, no-store" } });

    const c1 = ctx();
    const first = await servePage(req("/shop"), c1, cache, render, 0);
    expect(first.headers.get("X-Page-Cache")).toBe("MISS");
    expect(await first.text()).toBe("page 1");

    const second = await servePage(req("/shop"), ctx(), cache, render, 1000);
    expect(second.headers.get("X-Page-Cache")).toBe("HIT");
    expect(await second.text()).toBe("page 1");
    expect(second.headers.get("Cache-Control")).toBe("public, max-age=0, must-revalidate");

    const c3 = ctx();
    const stale = await servePage(req("/shop"), c3, cache, render, (FRESH_SECONDS + 1) * 1000);
    expect(stale.headers.get("X-Page-Cache")).toBe("STALE");
    expect(await stale.text()).toBe("page 1");
    await Promise.all(c3.tasks);
    expect(renders).toBe(2);

    const fresh = await servePage(req("/shop"), ctx(), cache, render, (FRESH_SECONDS + 2) * 1000);
    expect(await fresh.text()).toBe("page 2");
  });

  it("never stores errors", async () => {
    const cache = new MemCache() as unknown as Cache;
    let renders = 0;
    const render = async () => (renders++, new Response("oops", { status: 500 }));
    await servePage(req("/"), ctx(), cache, render, 0);
    await servePage(req("/"), ctx(), cache, render, 1);
    expect(renders).toBe(2);
  });

  it("ignores a copy made by an earlier deploy, so old CSS links are never served", async () => {
    const cache = new MemCache() as unknown as Cache;
    let renders = 0;
    const render = async () => (renders++, new Response(`page ${renders}`, { status: 200 }));
    await servePage(req("/"), ctx(), cache, render, 0, "deploy-a");
    const same = await servePage(req("/"), ctx(), cache, render, 1, "deploy-a");
    expect(same.headers.get("X-Page-Cache")).toBe("HIT");
    const next = await servePage(req("/"), ctx(), cache, render, 2, "deploy-b");
    expect(next.headers.get("X-Page-Cache")).toBe("MISS");
    expect(await next.text()).toBe("page 2");
    expect(next.headers.get("x-edge-version")).toBeNull();
  });
});
