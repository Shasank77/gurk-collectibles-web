import { NextResponse, type NextRequest } from "next/server";

/**
 * Kept as middleware.ts (edge) rather than Next 16 proxy.ts: OpenNext on Cloudflare only
 * supports proxy.ts experimentally.
 *
 * - /admin always needs ADMIN_PASSWORD (any username). With no ADMIN_PASSWORD set, /admin is
 *   closed everywhere except `next dev`.
 * - The rest of the site needs PREVIEW_PASSWORD while SITE_LIVE isn't "true". Unset it locally
 *   to browse freely.
 */
/**
 * One address for search engines: once SITE_URL is the real domain, www.* and the old
 * *.workers.dev production address 301 to it. Branch preview URLs and the Stripe webhook are left alone.
 */
export function canonicalRedirect(host: string, path: string, siteUrl: string | undefined): string | null {
  if (!siteUrl || path === "/api/stripe/webhook") return null;
  let target: URL;
  try {
    target = new URL(siteUrl);
  } catch {
    return null;
  }
  const h = host.toLowerCase().split(":")[0];
  if (h === target.hostname || target.hostname.endsWith(".workers.dev")) return null;
  const isWww = h === `www.${target.hostname}`;
  const isOldProd = h === "gurk-collectibles-web.ghimiresha.workers.dev";
  return isWww || isOldProd ? `${target.origin}${path}` : null;
}

export function middleware(req: NextRequest) {
  const to = canonicalRedirect(req.headers.get("host") ?? "", req.nextUrl.pathname + req.nextUrl.search, process.env.SITE_URL);
  if (to) return NextResponse.redirect(to, 301);

  const isAdmin = req.nextUrl.pathname === "/admin" || req.nextUrl.pathname.startsWith("/admin/");

  if (isAdmin) {
    const password = process.env.ADMIN_PASSWORD;
    if (!password) {
      return process.env.NODE_ENV === "development"
        ? NextResponse.next()
        : new NextResponse("Admin is not set up (ADMIN_PASSWORD missing).", { status: 503 });
    }
    return checkBasicAuth(req, password, "Gurk Collectibles admin");
  }

  // Stripe can't send a password: the webhook checks Stripe's signature instead.
  if (req.nextUrl.pathname === "/api/stripe/webhook") return NextResponse.next();

  const preview = process.env.PREVIEW_PASSWORD;
  if (!preview || process.env.SITE_LIVE === "true") return NextResponse.next();
  return checkBasicAuth(req, preview, "Gurk Collectibles preview");
}

function checkBasicAuth(req: NextRequest, password: string, realm: string) {
  const header = req.headers.get("authorization") ?? "";
  if (header.startsWith("Basic ")) {
    try {
      const decoded = atob(header.slice(6));
      if (decoded.slice(decoded.indexOf(":") + 1) === password) return NextResponse.next();
    } catch {
      // malformed header: fall through to 401
    }
  }
  return new NextResponse(`${realm}. Password required.`, {
    status: 401,
    headers: { "WWW-Authenticate": `Basic realm="${realm}"` },
  });
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
