/**
 * Worker entry: the OpenNext (Next.js) worker behind an edge page cache. See src/lib/edgeCache.ts
 * for why (Cloudflare free-plan CPU limit). Built by `opennextjs-cloudflare build`, bundled by wrangler.
 */
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore -- generated at build time by opennextjs-cloudflare
import nextWorker from "./.open-next/worker.js";
import { isCacheable, servePage } from "./src/lib/edgeCache";
import { adminGuessLimited, overLimit, type Limiters } from "./src/lib/rateLimit";
import { handleTrack, type TrackEnv } from "./src/lib/analytics";

// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore -- generated at build time by opennextjs-cloudflare
export { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from "./.open-next/worker.js";

type Env = { SITE_LIVE?: string; ADMIN_PASSWORD?: string; CF_VERSION_METADATA?: { id?: string } } & Limiters & TrackEnv;
type Ctx = { waitUntil(p: Promise<unknown>): void; passThroughOnException(): void };
type Handler = { fetch(req: Request, env: Env, ctx: Ctx): Promise<Response> };

const next = nextWorker as Handler;

const worker = {
  async fetch(req: Request, env: Env, ctx: Ctx): Promise<Response> {
    const limited = (await overLimit(req, env)) ?? (await adminGuessLimited(req, env));
    if (limited) return limited;
    // Visitor counts (src/lib/analytics.ts): answered here so Next.js never runs for a beacon.
    if (new URL(req.url).pathname === "/api/track") return handleTrack(req, env, (p) => ctx.waitUntil(p));
    const cache = (caches as unknown as { default: Cache }).default;
    if (!isCacheable(req, env.SITE_LIVE === "true")) return next.fetch(req, env, ctx);
    return servePage(req, ctx, cache, () => next.fetch(req, env, ctx), Date.now(), env.CF_VERSION_METADATA?.id ?? "");
  },
};

export default worker;
