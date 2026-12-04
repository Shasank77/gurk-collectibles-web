import { describe, expect, it } from "vitest";
import { buildQuery, roundUp99, searchCards, toHit } from "../cardLookup";

const rates = { usd: 1.5, eur: 1.8, markup: 0.1 };

describe("buildQuery", () => {
  it("splits name words and the card number", () => {
    expect(buildQuery("charizard ex 223/197")).toBe('name:"charizard ex*" number:223');
    expect(buildQuery("Pikachu")).toBe('name:"Pikachu*"');
    expect(buildQuery("Blaziken VMAX TG15")).toBe('name:"Blaziken VMAX*" number:TG15');
    expect(buildQuery("Squirtle 007")).toBe('name:"Squirtle*" number:7');
    expect(buildQuery('  "  ')).toBe("");
  });
});

describe("toHit", () => {
  const card = {
    id: "sv3-223", name: "Charizard ex", number: "223", rarity: "Special Illustration Rare",
    set: { name: "Obsidian Flames", printedTotal: 197 }, images: { small: "https://img/s.png" },
    tcgplayer: { url: "https://tcgplayer/x", prices: { holofoil: { market: 100 } } },
    cardmarket: { prices: { trendPrice: 80 } },
  };
  it("builds the Item text, AUD market and suggested price", () => {
    const h = toHit(card, rates);
    expect(h.item).toBe("Charizard ex (Obsidian Flames, Special Illustration Rare • 223/197)");
    expect(h.usd).toBe(100);
    expect(h.aud).toBe(150);
    expect(h.suggested).toBe(165.99);
    expect(h.priceChartingUrl).toContain("pricecharting.com");
  });
  it("falls back to Cardmarket, then to no price", () => {
    expect(toHit({ ...card, tcgplayer: undefined }, rates).aud).toBe(144);
    expect(toHit({ ...card, tcgplayer: undefined, cardmarket: undefined }, rates).suggested).toBeNull();
  });
  it("pads short numbers to the set size", () => {
    expect(toHit({ ...card, number: "7", set: { name: "151", printedTotal: 165 } }, rates).item).toContain("007/165");
  });
});

describe("roundUp99", () => {
  it("rounds up to .99", () => {
    expect(roundUp99(52.1)).toBe(52.99);
    expect(roundUp99(0.3)).toBe(0.99);
  });
});

describe("searchCards", () => {
  it("calls the API with the query and key", async () => {
    let seen = "";
    let key = "";
    const fake = (async (url: string, init?: RequestInit) => {
      seen = url;
      key = (init?.headers as Record<string, string>)["X-Api-Key"];
      return new Response(JSON.stringify({ data: [{ id: "a", name: "Mew", number: "151", set: { name: "151" } }] }));
    }) as unknown as typeof fetch;
    const hits = await searchCards("mew 151", { fetch: fake, apiKey: "k", rates });
    expect(new URL(seen).searchParams.get("q")).toBe('name:"mew*" number:151');
    expect(key).toBe("k");
    expect(hits[0].name).toBe("Mew");
  });
  it("throws a friendly error on a bad response", async () => {
    const fake = (async () => new Response("", { status: 429 })) as unknown as typeof fetch;
    await expect(searchCards("mew", { fetch: fake, rates })).rejects.toThrow("429");
  });
});
