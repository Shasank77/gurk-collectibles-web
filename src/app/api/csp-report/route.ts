import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

type Report = { "csp-report"?: Record<string, unknown> };

/**
 * Receives Content-Security-Policy-Report-Only reports and writes a one-line summary to the Worker's logs
 * (Cloudflare → Workers → gurk-collectibles-web → Logs). Only the directive and the blocked address are kept;
 * the page address is cut to its path, so no visitor details are logged.
 */
export async function POST(req: Request) {
  const text = (await req.text().catch(() => "")).slice(0, 8000);
  try {
    const r = (JSON.parse(text) as Report)["csp-report"] ?? {};
    const page = String(r["document-uri"] ?? "");
    let path = "";
    try {
      path = new URL(page).pathname;
    } catch {
      // not a URL
    }
    console.warn("[csp]", String(r["violated-directive"] ?? r["effective-directive"] ?? "?"), String(r["blocked-uri"] ?? "?").slice(0, 200), path);
  } catch {
    // not a CSP report
  }
  return new NextResponse(null, { status: 204 });
}
