/**
 * Edge page cache, so the Worker stays inside Cloudflare's free-plan CPU limit (10 ms a request).
 *
 * Rendering a Next.js page costs more CPU than the free plan allows, and Cloudflare kills the
 * request when it goes over (broken pages). A copy served from Cloudflare's cache costs well under
 * 1 ms, so public pages are rendered at most once per FRESH_SECONDS per data centre. Older copies
 * are still served straight away while a fresh one renders in the background, so a visitor never
 * waits on (or loses) a render.
 *
 * Never cached: admin, API, cart, order pages, anything with a password, form posts, errors.
 */

export const FRESH_SECONDS = 5 * 60;
/** Keep a stale copy this long, to serve while refreshing. */
export const KEEP_SECONDS = 7 * 24 * 60 * 60;

const PRIVATE_PREFIXES = ["/admin", "/account", "/api/", "/cart", "/order", "/img/", "/_next/"];
const CACHED_AT = "x-edge-cached-at";
/** Which deploy rendered the copy. A copy from an older deploy links CSS/JS files that no longer exist. */
const VERSION = "x-edge-version";
const KEY_HOST = "https://page-cache.internal";
/**
 * Query parameters that change what a public page shows (the shop filters in src/lib/browse.ts). Anything else, like
 * utm_source, fbclid or a random value, is left out of the key, so it can't force a fresh render on every request.
 */
const PAGE_PARAMS = ["q", "sort", "min", "max", "page", "cond", "lang", "set", "grade", "sale"];

/** Whether this request may be answered from (and stored in) the page cache. */
export function isCacheable(req: Request, siteLive: boolean): boolean {
  if (!siteLive || req.method !== "GET") return false;
  if (req.headers.has("authorization") || req.headers.has("next-action")) return false;
  const path = new URL(req.url).pathname;
  return !PRIVATE_PREFIXES.some((p) => path === p.replace(/\/$/, "") || path.startsWith(p));
}

async function sha1(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Cache key: host + path + the shop filter parameters (in a fixed order), plus the headers Next.js varies its in-app navigation (RSC)
 * responses on, so a page and its navigation data never get mixed up.
 */
export async function cacheKey(req: Request): Promise<Request> {
  const url = new URL(req.url);
  const h = req.headers;
  const rsc = h.get("rsc") === "1";
  let variant = "html";
  if (rsc) {
    const parts = ["next-router-prefetch", "next-router-segment-prefetch", "next-router-state-tree", "next-url"].map(
      (n) => h.get(n) ?? "",
    );
    variant = `rsc-${await sha1(parts.join("\n"))}`;
  }
  const kept = new URLSearchParams();
  for (const k of PAGE_PARAMS) {
    const v = url.searchParams.get(k);
    if (v !== null && v !== "") kept.set(k, v);
  }
  return new Request(`${KEY_HOST}/${url.host}${url.pathname}?${kept}&__v=${variant}`);
}

/** Plain page keys for a path (used to drop the cache after an admin edit). */
export function pageKey(host: string, path: string): Request {
  return new Request(`${KEY_HOST}/${host}${path}?&__v=html`);
}

function storable(res: Response): boolean {
  return res.status === 200 && !res.headers.has("set-cookie");
}

/** Copy of a response, stamped and marked cacheable, for cache.put. */
function forStore(res: Response, now: number, version: string): Response {
  const headers = new Headers(res.headers);
  headers.set("Cache-Control", `public, max-age=${KEEP_SECONDS}`);
  headers.set(CACHED_AT, String(now));
  headers.set(VERSION, version);
  headers.delete("Vary");
  return new Response(res.body, { status: res.status, headers });
}

/** What the visitor gets: browsers always check back, so they never keep an old page. */
function forClient(res: Response, state: "HIT" | "STALE" | "MISS"): Response {
  const headers = new Headers(res.headers);
  headers.set("Cache-Control", "public, max-age=0, must-revalidate");
  headers.delete(CACHED_AT);
  headers.delete(VERSION);
  headers.set("X-Page-Cache", state);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

type Ctx = { waitUntil(p: Promise<unknown>): void };
type Render = () => Promise<Response>;

export async function servePage(
  req: Request,
  ctx: Ctx,
  cache: Cache,
  render: Render,
  now: number = Date.now(),
  version: string = "",
): Promise<Response> {
  const key = await cacheKey(req);
  const cached = await cache.match(key).catch(() => undefined);
  // A copy made by an earlier deploy points at that deploy's CSS and JS files, which Cloudflare
  // deletes on the next deploy (unstyled page). Never serve it, not even while refreshing.
  const hit = cached && (cached.headers.get(VERSION) ?? "") === version ? cached : undefined;

  const refresh = async () => {
    const res = await render();
    if (storable(res)) await cache.put(key, forStore(res.clone(), now, version)).catch(() => undefined);
    return res;
  };

  if (hit) {
    const age = (now - Number(hit.headers.get(CACHED_AT) ?? 0)) / 1000;
    if (age < FRESH_SECONDS) return forClient(hit, "HIT");
    ctx.waitUntil(refresh().catch(() => undefined));
    return forClient(hit, "STALE");
  }

  const res = await refresh();
  return storable(res) ? forClient(res, "MISS") : res;
}

/** Drop the cached home and shop pages (best effort, this data centre) after a Sheet edit. */
export async function purgeShopPages(siteUrl: string, categorySlugs: string[]): Promise<void> {
  const cache = typeof caches !== "undefined" ? (caches as unknown as { default?: Cache }).default : undefined;
  if (!cache) return;
  let host: string;
  try {
    host = new URL(siteUrl).host;
  } catch {
    return;
  }
  const paths = ["/", "/shop", ...categorySlugs.map((s) => `/shop/${s}`)];
  await Promise.all(paths.map((p) => cache.delete(pageKey(host, p)).catch(() => false)));
}
