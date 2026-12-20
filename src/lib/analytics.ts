/**
 * Our own visitor counts, kept in the free Cloudflare D1 database "gurk-analytics" (binding ANALYTICS, see
 * wrangler.jsonc and migrations/analytics/0001_events.sql). Shown on /admin/visitors.
 *
 * How it counts:
 * - The browser sends a tiny beacon to POST /api/track (src/components/Analytics.tsx): a page view, a ♡ save,
 *   an add to cart, a checkout start. Bots that don't run JavaScript never send one; known bot user agents are dropped.
 * - worker.ts answers /api/track itself, before Next.js runs, so it costs well under 1 ms of CPU.
 * - No cookie and no IP is stored. A visitor is a hash of IP + browser + the Sydney date + a secret salt, so the same
 *   person counts once a day and can't be followed from one day to the next ("visits", like Plausible/Fathom).
 * - Branch previews and the owner (who can switch counting off on /admin/visitors) are left out.
 */

export const EVENT_TYPES = ["view", "save", "unsave", "cart_add", "checkout"] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export type TrackBody = { t: EventType; p: string; s?: string; r?: string; q?: string };

export type EventRow = {
  ts: number;
  day: string;
  type: EventType;
  path: string;
  sku: string;
  visitor: string;
  source: string;
  device: string;
  country: string;
  q: string;
};

/** Minimal D1 surface used here (and by the admin report), so tests can pass a fake. */
export type D1Like = {
  prepare(sql: string): {
    bind(...values: unknown[]): {
      run(): Promise<unknown>;
      all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
    };
  };
};

const clip = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : "");

/** Parse and check a beacon body. Anything odd returns null and is ignored. */
export function parseTrack(raw: string): TrackBody | null {
  if (!raw || raw.length > 2000) return null;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  if (!EVENT_TYPES.includes(o.t as EventType)) return null;
  const p = clip(o.p, 300);
  if (!p.startsWith("/")) return null;
  return { t: o.t as EventType, p, s: clip(o.s, 40), r: typeof o.r === "string" ? o.r.slice(0, 500) : undefined, q: clip(o.q, 80) };
}

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|pingdom|monitor|curl|wget|python|httpclient|go-http|axios|node-fetch/i;
export const isBot = (ua: string) => !ua || BOT.test(ua);

export function deviceOf(ua: string): "phone" | "tablet" | "desktop" {
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(ua)) return "tablet";
  if (/mobi|iphone|ipod|android/i.test(ua)) return "phone";
  return "desktop";
}

/** The SKU in a product URL: /product/charizard-ex-...-p095 -> P095 (unit suffixes like s003-2 map to S003). */
export function skuFromPath(path: string): string {
  const m = /^\/product\/[^/?#]*?-([a-z]+\d+)(?:-\d+)?\/?$/i.exec(path.split(/[?#]/)[0]);
  return m ? m[1].toUpperCase() : "";
}

/** Base SKU for a cart unit or product: S003-2 -> S003. */
export const baseOf = (sku: string) => sku.trim().toUpperCase().replace(/-\d+$/, "");

const SOURCES: [RegExp, string][] = [
  [/(^|\.)google\./, "Google"],
  [/(^|\.)bing\.com$/, "Bing"],
  [/duckduckgo\.com$/, "DuckDuckGo"],
  [/(^|\.)instagram\.com$/, "Instagram"],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$/, "Facebook"],
  [/(^|\.)ebay\./, "eBay"],
  [/(^|\.)reddit\.com$/, "Reddit"],
  [/(^|\.)tiktok\.com$/, "TikTok"],
  [/(^|\.)(t\.co|twitter\.com|x\.com)$/, "X"],
  [/(^|\.)youtube\.com$/, "YouTube"],
  [/(^|\.)discord(app)?\.com$/, "Discord"],
];

/**
 * Where a visit came from, for the first page of a visit only: utm_source wins, then the referrer's site, else "Direct"
 * (typed, bookmarked, or an app that hides the referrer). Returns "" for a click inside our own site.
 */
export function sourceOf(referrer: string, path: string, ownHost: string): string {
  const utm = /[?&]utm_source=([^&#]+)/i.exec(path)?.[1];
  if (utm) {
    try {
      return decodeURIComponent(utm).slice(0, 40).toLowerCase();
    } catch {
      return utm.slice(0, 40).toLowerCase();
    }
  }
  if (!referrer) return "Direct";
  let host: string;
  try {
    host = new URL(referrer).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "Direct";
  }
  if (host === ownHost.replace(/^www\./, "")) return "";
  return SOURCES.find(([re]) => re.test(host))?.[1] ?? host.slice(0, 60);
}

export const sydneyDay = (now: Date = new Date()) => now.toLocaleDateString("en-CA", { timeZone: "Australia/Sydney" });

/** Daily visitor id: first 16 hex chars of SHA-256(salt|day|ip|ua). */
export async function visitorId(salt: string, day: string, ip: string, ua: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}|${day}|${ip}|${ua}`);
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", data));
  return [...hash.slice(0, 8)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Turn a beacon into a row. `first` beacons carry the referrer; later ones in the same page load don't. */
export async function toRow(
  body: TrackBody,
  ctx: { ip: string; ua: string; country: string; host: string; salt: string; now: Date },
): Promise<EventRow> {
  const day = sydneyDay(ctx.now);
  const path = body.p.split("#")[0];
  const sku = body.s ? baseOf(body.s) : body.t === "view" ? skuFromPath(path) : "";
  return {
    ts: ctx.now.getTime(),
    day,
    type: body.t,
    path: path.split("?")[0],
    sku,
    visitor: await visitorId(ctx.salt, day, ctx.ip, ctx.ua),
    source: body.t === "view" && body.r !== undefined ? sourceOf(body.r, path, ctx.host) : "",
    device: deviceOf(ctx.ua),
    country: ctx.country.slice(0, 2),
    q: (body.q ?? "").trim().toLowerCase(),
  };
}

export const INSERT_SQL =
  "INSERT INTO events (ts, day, type, path, sku, visitor, source, device, country, q) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";

/** Rows older than this are deleted now and then, so the database stays small. */
export const KEEP_DAYS = 400;

export type TrackEnv = { ANALYTICS?: D1Like; ANALYTICS_SALT?: string; ADMIN_PASSWORD?: string; SITE_URL?: string };

/** Is this request for the real site (not a branch preview or local dev)? With no SITE_URL set, everything counts. */
export function isProductionHost(reqUrl: string, siteUrl?: string): boolean {
  if (!siteUrl) return true;
  try {
    const want = new URL(siteUrl).hostname.replace(/^www\./, "");
    return new URL(reqUrl).hostname.replace(/^www\./, "") === want;
  } catch {
    return true;
  }
}

/** POST /api/track, answered in worker.ts. Always 204 so a beacon never shows an error. */
export async function handleTrack(
  req: Request,
  env: TrackEnv,
  waitUntil: (p: Promise<unknown>) => void,
  now: Date = new Date(),
): Promise<Response> {
  const done = new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
  const db = env.ANALYTICS;
  const ua = req.headers.get("user-agent") ?? "";
  if (!db || req.method !== "POST" || isBot(ua) || !isProductionHost(req.url, env.SITE_URL)) return done;
  const body = parseTrack(await req.text().catch(() => ""));
  if (!body || body.p.startsWith("/admin")) return done;
  const cf = (req as Request & { cf?: { country?: string } }).cf;
  const row = await toRow(body, {
    ip: req.headers.get("cf-connecting-ip") ?? "",
    ua,
    country: cf?.country ?? "",
    host: new URL(req.url).hostname.toLowerCase(),
    salt: env.ANALYTICS_SALT || env.ADMIN_PASSWORD || "gurk",
    now,
  });
  const write = db
    .prepare(INSERT_SQL)
    .bind(row.ts, row.day, row.type, row.path, row.sku, row.visitor, row.source, row.device, row.country, row.q)
    .run()
    .then(() => {
      if (Math.random() < 0.01) {
        const cutoff = sydneyDay(new Date(now.getTime() - KEEP_DAYS * 86_400_000));
        return db.prepare("DELETE FROM events WHERE day < ?").bind(cutoff).run();
      }
    })
    .catch(() => undefined);
  waitUntil(write);
  return done;
}
