import { getProducts } from "@/lib/catalogue";
import { googleFeed } from "@/lib/feed";
import { site } from "@/lib/site";

export const dynamic = "force-dynamic";

/** Product feed for Google Merchant Center (free Shopping listings). Fetched by Google once a day. */
export async function GET() {
  const xml = googleFeed(await getProducts(), site.url, site.name);
  return new Response(xml, {
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
