/**
 * Per-visitor limits on the routes a bot could abuse, checked in worker.ts before Next.js runs (costs well under
 * 1 ms of CPU). Uses Cloudflare's free Workers Rate Limiting bindings (wrangler.jsonc "ratelimits"). Counts are
 * approximate and kept per Cloudflare location, which is fine for stopping scripts; a real buyer never comes near them.
 *
 * - checkout: 3 a minute per IP. Each checkout holds up to 20 items for 30 minutes, so this stops a script from
 *   keeping stock off sale.
 * - forms: 5 posts a minute per IP to any page: /account (sign-in emails, which share the shop's 80-a-day email allowance)
 *   and /we-buy (sell-us form).
 * - api: 60 a minute per IP to /api/cart and /api/search, which read the Sheet, and (counted separately) to the
 *   /api/track visitor beacon.
 * - admin: 10 wrong admin passwords a minute per IP. Only wrong guesses count, so the owner is never slowed down.
 */

export type Limiter = { limit(opts: { key: string }): Promise<{ success: boolean }> };
export type Limiters = { RL_CHECKOUT?: Limiter; RL_FORMS?: Limiter; RL_API?: Limiter; RL_ADMIN?: Limiter };

type Rule = { binding: keyof Limiters; group: string };

const isAdminPath = (path: string) => path === "/admin" || path.startsWith("/admin/");

/** Which limit (if any) a request counts against. */
export function ruleFor(method: string, path: string): Rule | null {
  if (method === "POST" && path === "/api/checkout") return { binding: "RL_CHECKOUT", group: "checkout" };
  // Any other post outside the admin is a form (server action). Next.js runs an action whichever page address it is sent
  // to, so the limit can't depend on the address being the form's own page.
  if (method === "POST" && !path.startsWith("/api/") && !isAdminPath(path)) {
    return { binding: "RL_FORMS", group: path === "/we-buy" ? "we-buy" : "account" };
  }
  if (path === "/api/cart" || path === "/api/search" || path === "/api/track") return { binding: "RL_API", group: path.slice(5) };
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

/** The password in an HTTP Basic auth header (any username), or null. */
function basicPassword(header: string | null): string | null {
  if (!header?.startsWith("Basic ")) return null;
  try {
    const decoded = atob(header.slice(6));
    return decoded.slice(decoded.indexOf(":") + 1);
  } catch {
    return null;
  }
}

/**
 * Brute-force guard for /admin: a request carrying a wrong admin password counts against RL_ADMIN, and once an IP
 * is over the limit its wrong guesses get 429 instead of being checked. The right password is never counted or
 * blocked. (The password itself is still checked by the middleware and every admin action.)
 */
export async function adminGuessLimited(req: Request, env: Limiters & { ADMIN_PASSWORD?: string }): Promise<Response | null> {
  const password = env.ADMIN_PASSWORD;
  const limiter = env.RL_ADMIN;
  const ip = clientIp(req);
  if (!password || !limiter || !ip || !isAdminPath(new URL(req.url).pathname)) return null;
  const given = basicPassword(req.headers.get("authorization"));
  if (given === null || given === password) return null;
  const ok = await limiter
    .limit({ key: `admin:${ip}` })
    .then((r) => r.success)
    .catch(() => true);
  return ok ? null : new Response("Too many wrong passwords. Wait a minute and try again.", { status: 429, headers: { "Retry-After": "60" } });
}
