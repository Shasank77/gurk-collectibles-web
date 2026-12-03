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
export function middleware(req: NextRequest) {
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
