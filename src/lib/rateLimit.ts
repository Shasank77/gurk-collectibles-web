/**
 * Per-visitor limits on the routes a bot could abuse, checked in worker.ts before Next.js runs (costs well under
 * 1 ms of CPU). Uses Cloudflare's free Workers Rate Limiting bindings (wrangler.jsonc "ratelimits"). Counts are
 * approximate and kept per Cloudflare location, which is fine for stopping scripts; a real buyer never comes near them.
 *
 * - checkout: 3 a minute per IP. Each checkout holds up to 20 items for 30 minutes, so this stops a script from
 *   keeping stock off sale.
 * - forms: 5 posts a minute per IP to /account (sign-in emails, which share the shop's 80-a-day email allowance)
 *   and /we-buy (sell-us form).
 * - api: 60 a minute per IP to /api/cart and /api/search, which read the Sheet.
 */

export type Limiter = { limit(opts: { key: string }): Promise<{ success: boolean }> };
export type Limiters = { RL_CHECKOUT?: Limiter; RL_FORMS?: Limiter; RL_API?: Limiter };

type Rule = { binding: keyof Limiters; group: string };

/** Which limit (if any) a request counts against. */
export function ruleFor(method: string, path: string): Rule | null {
  if (method === "POST" && path === "/api/checkout") return { binding: "RL_CHECKOUT", group: "checkout" };
  if (method === "POST" && (path === "/account" || path.startsWith("/account/") || path === "/we-buy")) {
    return { binding: "RL_FORMS", group: path === "/we-buy" ? "we-buy" : "account" };
  }
  if (path === "/api/cart" || path === "/api/search") return { binding: "RL_API", group: path.slice(5) };
  return null;
}

/** The visitor's IP as Cloudflare saw it. Empty when unknown (local dev), which skips the limit. */
export const clientIp = (req: Request) => req.headers.get("cf-connecting-ip") ?? "";

/**
 * A 429 response when the visitor is over the limit, otherwise null. Missing bindings (local dev, tests) or a
 * limiter error never block anyone.
 */
export async function overLimit(req: Request, env: Limiters): Promise<Response | null> {
  const rule = ruleFor(req.method, new URL(req.url).pathname);
  if (!rule) return null;
  const limiter = env[rule.binding];
  const ip = clientIp(req);
  if (!limiter || !ip) return null;
  const ok = await limiter
    .limit({ key: `${rule.group}:${ip}` })
    .then((r) => r.success)
    .catch(() => true);
  if (ok) return null;
  const message = "Too many tries in a short time. Please wait a minute and try again.";
  const isApi = rule.group !== "account" && rule.group !== "we-buy";
  return isApi
    ? Response.json({ error: message }, { status: 429, headers: { "Retry-After": "60" } })
    : new Response(message, { status: 429, headers: { "Retry-After": "60", "content-type": "text/plain; charset=utf-8" } });
}
