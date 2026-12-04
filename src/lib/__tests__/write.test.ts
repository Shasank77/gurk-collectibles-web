import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { writeSheet } = await import("../inventory/write");

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function stubFetch(body: string) {
  const fn = vi.fn(async () => new Response(body, { status: 200 }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

describe("writeSheet", () => {
  it("needs the Sheet connected", async () => {
    vi.stubEnv("INVENTORY_SOURCE_URL", "");
    await expect(writeSheet({ action: "update", sku: "P1" })).rejects.toThrow(/isn't connected/);
  });

  it("posts JSON with the trimmed token and returns the SKU", async () => {
    vi.stubEnv("INVENTORY_SOURCE_URL", "https://script.example/exec ");
    vi.stubEnv("INVENTORY_TOKEN", " abc+1 ");
    const fetch = stubFetch(JSON.stringify({ ok: true, sku: "P201", photos: ["https://x/1"] }));
    const out = await writeSheet({ action: "add", item: "Eevee", type: "Pokémon card", condition: "NM", status: "In stock", photos: [] });
    expect(out).toMatchObject({ sku: "P201", photos: ["https://x/1"] });
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://script.example/exec?token=abc%2B1");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toMatchObject({ action: "add", item: "Eevee" });
  });

  it("surfaces Sheet errors and old script versions", async () => {
    vi.stubEnv("INVENTORY_SOURCE_URL", "https://script.example/exec");
    vi.stubEnv("INVENTORY_TOKEN", "t");
    stubFetch(JSON.stringify({ error: "SKU X9 not found" }));
    await expect(writeSheet({ action: "update", sku: "X9" })).rejects.toThrow("SKU X9 not found");
    stubFetch("<html>Script function not found: doPost</html>");
    await expect(writeSheet({ action: "update", sku: "X9" })).rejects.toThrow(/New version/);
  });
});

describe("writeSheet edit and duplicate", () => {
  it("sends photo order and the duplicate action as given", async () => {
    vi.stubEnv("INVENTORY_SOURCE_URL", "https://script.example/exec");
    vi.stubEnv("INVENTORY_TOKEN", "t");
    let fetch = stubFetch(JSON.stringify({ ok: true, sku: "P1", photos: ["https://x/2", "https://x/1"] }));
    const photos = [{ url: "https://x/2" }, { name: "a.jpg", mimeType: "image/jpeg", data: "AAA" }];
    const out = await writeSheet({ action: "update", sku: "P1", item: "Eevee", description: "Sharp", photos });
    expect(out.photos).toEqual(["https://x/2", "https://x/1"]);
    expect(JSON.parse(String((fetch.mock.calls[0] as unknown as [string, RequestInit])[1].body)).photos).toEqual(photos);
    fetch = stubFetch(JSON.stringify({ ok: true, sku: "S033-7" }));
    expect((await writeSheet({ action: "duplicate", sku: "S033" })).sku).toBe("S033-7");
  });
});
