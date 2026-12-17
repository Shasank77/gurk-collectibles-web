import { categories } from "@/lib/catalogue";
import { freeShippingOver } from "@/lib/checkout";
import { llmsTxt } from "@/lib/llmsTxt";
import { site } from "@/lib/site";

export const dynamic = "force-dynamic";

/** A plain-text map of the site for AI assistants (see https://llmstxt.org). */
export async function GET() {
  const body = llmsTxt({
    name: site.name,
    url: site.url,
    tagline: site.tagline,
    location: site.location,
    ebayUrl: site.ebayUrl,
    freeShippingOver: freeShippingOver(),
    categories,
  });
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
