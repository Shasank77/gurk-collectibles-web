import { isDriveId, snapWidth } from "@/lib/images";

const YEAR = 60 * 60 * 24 * 365;

type CfCaches = { default: Cache };

/**
 * Product photo proxy: fetches the Drive image at a phone-friendly width once, then serves it from
 * Cloudflare's edge cache (free). Photo IDs never change content (a new photo is a new file), so
 * responses are cached for a year.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isDriveId(id)) return new Response("Not found", { status: 404 });
  const width = snapWidth(Number(new URL(req.url).searchParams.get("w")) || 800);

  const cacheKey = new Request(`https://img-cache.internal/${id}/${width}`);
  const cache = typeof caches !== "undefined" ? (caches as unknown as CfCaches).default : undefined;
  const hit = await cache?.match(cacheKey).catch(() => undefined);
  if (hit) return hit;

  let upstream: Response;
  try {
    upstream = await fetch(`https://lh3.googleusercontent.com/d/${id}=w${width}`, { redirect: "follow" });
  } catch {
    return new Response("Image unavailable", { status: 502, headers: { "Cache-Control": "no-store" } });
  }
  const type = upstream.headers.get("content-type") ?? "";
  if (!upstream.ok || !type.startsWith("image/")) {
    // Don't cache failures (Drive rate limit, unshared file): the next visitor tries again.
    return new Response("Image unavailable", { status: 502, headers: { "Cache-Control": "no-store" } });
  }
  const res = new Response(upstream.body, {
    headers: {
      "Content-Type": type,
      "Cache-Control": `public, max-age=${YEAR}, immutable`,
      "X-Content-Type-Options": "nosniff",
    },
  });
  await cache?.put(cacheKey, res.clone()).catch(() => undefined);
  return res;
}
