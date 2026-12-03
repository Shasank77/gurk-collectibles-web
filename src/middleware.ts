import { NextResponse, type NextRequest } from "next/server";

/**
 * Private preview: when PREVIEW_PASSWORD is set and the site isn't live, every page asks for
 * HTTP basic auth (any username, that password). Unset it locally to browse freely.
 */
export function middleware(req: NextRequest) {
  const password = process.env.PREVIEW_PASSWORD;
  if (!password || process.env.SITE_LIVE === "true") return NextResponse.next();

  const header = req.headers.get("authorization") ?? "";
  if (header.startsWith("Basic ")) {
    const decoded = atob(header.slice(6));
    const supplied = decoded.slice(decoded.indexOf(":") + 1);
    if (supplied === password) return NextResponse.next();
  }
  return new NextResponse("Gurk Collectibles preview. Password required.", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Gurk Collectibles preview"' },
  });
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
