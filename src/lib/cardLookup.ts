/**
 * Card lookup for Admin → Add: searches the free Pokémon TCG API (pokemontcg.io), which carries
 * TCGplayer (USD) and Cardmarket (EUR) market prices. TCGplayer's own API is closed to new developers
 * and PriceCharting's is paid, so those two are linked instead.
 */
export type CardHit = {
  id: string;
  name: string;
  set: string;
  number: string;
  printedTotal?: number;
  rarity?: string;
  image?: string;
  /** Collectr-style Item text: "Name (Set, Rarity • 223/197)". */
  item: string;
  usd: number | null;
  eur: number | null;
  /** Market value in AUD from the USD (else EUR) price at the configured rates. */
  aud: number | null;
  /** Suggested list price: AUD market + markup, rounded up to .99 (the shop's pricing rule). */
  suggested: number | null;
  tcgplayerUrl?: string;
  priceChartingUrl: string;
};

type ApiCard = {
  id: string;
  name: string;
  number: string;
  rarity?: string;
  set?: { name?: string; printedTotal?: number };
  images?: { small?: string; large?: string };
  tcgplayer?: { url?: string; prices?: Record<string, { market?: number | null; mid?: number | null }> };
  cardmarket?: { prices?: { trendPrice?: number | null; averageSellPrice?: number | null } };
};

export type Rates = { usd: number; eur: number; markup: number };

const num = (v: string | undefined, d: number) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : d;
};

/** FX_USD_AUD, FX_EUR_AUD and PRICE_MARKUP (0.10 = +10%) can be set in Cloudflare. */
export function lookupRates(env: Record<string, string | undefined> = process.env): Rates {
  return { usd: num(env.FX_USD_AUD, 1.52), eur: num(env.FX_EUR_AUD, 1.77), markup: env.PRICE_MARKUP === "0" ? 0 : num(env.PRICE_MARKUP, 0.1) };
}

/** Up to the next price ending in .99: 52.10 -> 52.99, 165 -> 165.99. */
export const roundUp99 = (n: number) => Math.round((Math.floor(n + 1e-9) + 0.99) * 100) / 100;

/**
 * Turns "charizard 223", "Charizard ex 223/197" or "pikachu" into an API query: words become a
 * name match, a number (with or without /total) becomes number:N.
 */
export function buildQuery(input: string): string {
  const words = input.trim().replace(/[()•,]/g, " ").split(/\s+/).filter(Boolean);
  let number: string | undefined;
  const name: string[] = [];
  for (const w of words) {
    const m = w.match(/^#?([A-Za-z]{0,4}\d+)(?:\/\w+)?$/);
    if (m && !number && /\d/.test(w)) number = m[1].replace(/^0+(?=\d)/, "");
    else if (w.replace(/["\\*]/g, "")) name.push(w.replace(/["\\*]/g, ""));
  }
  const parts: string[] = [];
  if (name.length) parts.push(`name:"${name.join(" ")}*"`);
  if (number) parts.push(`number:${number}`);
  return parts.join(" ");
}

export function toHit(c: ApiCard, rates: Rates): CardHit {
  const prices = c.tcgplayer?.prices ?? {};
  const variants = ["holofoil", "normal", "reverseHolofoil", "1stEditionHolofoil", "unlimitedHolofoil", ...Object.keys(prices)];
  const v = variants.map((k) => prices[k]).find((p) => p && (p.market || p.mid));
  const usd = v ? (v.market ?? v.mid ?? null) : null;
  const eur = c.cardmarket?.prices?.trendPrice ?? c.cardmarket?.prices?.averageSellPrice ?? null;
  const aud = usd ? usd * rates.usd : eur ? eur * rates.eur : null;
  const set = c.set?.name ?? "";
  const total = c.set?.printedTotal;
  const numberText = total && /^\d+$/.test(c.number) ? `${c.number.padStart(String(total).length, "0")}/${total}` : c.number;
  const detail = [c.rarity, numberText].filter(Boolean).join(" • ");
  const q = encodeURIComponent([c.name, set, c.number].filter(Boolean).join(" "));
  return {
    id: c.id,
    name: c.name,
    set,
    number: c.number,
    printedTotal: total,
    rarity: c.rarity,
    image: c.images?.small,
    item: `${c.name} (${[set, detail].filter(Boolean).join(", ")})`,
    usd,
    eur,
    aud: aud === null ? null : Math.round(aud * 100) / 100,
    suggested: aud === null ? null : roundUp99(aud * (1 + rates.markup)),
    tcgplayerUrl: c.tcgplayer?.url,
    priceChartingUrl: `https://www.pricecharting.com/search-products?type=prices&q=${q}`,
  };
}

export async function searchCards(
  input: string,
  opts: { fetch?: typeof fetch; apiKey?: string; rates?: Rates } = {},
): Promise<CardHit[]> {
  const q = buildQuery(input);
  if (!q) return [];
  const url =
    "https://api.pokemontcg.io/v2/cards?" +
    new URLSearchParams({
      q,
      pageSize: "12",
      orderBy: "-set.releaseDate",
      select: "id,name,number,rarity,set,images,tcgplayer,cardmarket",
    });
  let res: Response;
  try {
    res = await (opts.fetch ?? fetch)(url, { headers: opts.apiKey ? { "X-Api-Key": opts.apiKey } : {} });
  } catch {
    throw new Error("Couldn't reach the card database (pokemontcg.io). Try again in a minute.");
  }
  if (!res.ok) throw new Error(`Card search failed (${res.status}). Try again in a minute.`);
  const body = (await res.json()) as { data?: ApiCard[] };
  const rates = opts.rates ?? lookupRates();
  return (body.data ?? []).map((c) => toHit(c, rates));
}
