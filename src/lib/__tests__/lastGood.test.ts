import { afterEach, describe, expect, it } from "vitest";
import { loadLastGood, saveLastGood } from "../inventory/lastGood";
import type { Inventory } from "../inventory/source";

class FakeCache {
  store = new Map<string, string>();
  async put(key: string, res: Response) {
    this.store.set(key, await res.text());
  }
  async match(key: string) {
    const v = this.store.get(key);
    return v === undefined ? undefined : new Response(v);
  }
}

const g = globalThis as { caches?: unknown };
const inv = { rows: [{ sku: "S001" }], sales: [], updatedAt: "2026-12-17", source: "sheet" } as unknown as Inventory;

describe("last good inventory backup", () => {
  afterEach(() => {
    delete g.caches;
  });

  it("does nothing outside a Worker", async () => {
    await saveLastGood(inv);
    expect(await loadLastGood()).toBeNull();
  });

  it("saves a live read and gives it back", async () => {
    const fake = new FakeCache();
    g.caches = { default: fake };
    await saveLastGood(inv);
    const back = await loadLastGood();
    expect(back?.rows).toHaveLength(1);
    expect(back?.source).toBe("sheet");
  });

  it("never saves the bundled sample or an empty read", async () => {
    const fake = new FakeCache();
    g.caches = { default: fake };
    await saveLastGood({ ...inv, source: "sample" });
    await saveLastGood({ ...inv, rows: [] });
    expect(fake.store.size).toBe(0);
  });
});
