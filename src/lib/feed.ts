import { sized } from "@/lib/images";
import { categoryOf, sellsOnSite, slugOf, titleOf, type Product } from "@/lib/catalogue";

/**
 * Google Merchant Center product feed (RSS 2.0 with the g: namespace), for free Shopping listings.
 * Only items a shopper can buy on this site: priced, with a photo, and not eBay-only (coins).
 * Prices are GST-inclusive AUD, which is what Google expects for Australia.
 */
export function feedItems(products: Product[], env: Record<string, string | undefined> = process.env) {
  return products.filter((p) => p.price !== null && p.price > 0 && p.images.length > 0 && sellsOnSite(p, env));
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

/** Google's "Collectible Trading Cards" category. */
const GOOGLE_CATEGORY = "Arts & Entertainment > Hobbies & Creative Arts > Collectibles > Collectible Trading Cards";
const COIN_CATEGORY = "Arts & Entertainment > Hobbies & Creative Arts > Collectibles > Collectible Coins & Currency";

export function describeProduct(p: Product): string {
  if (p.description.trim()) return p.description.trim();
  const bits = [
    [p.name, p.set && `from ${p.set}`, p.number && `(${p.number})`].filter(Boolean).join(" "),
    p.rarity,
    p.condition && `Condition: ${p.condition}`,
    p.language === "Japanese" ? "Japanese language" : null,
    "Sent from Grafton, NSW with tracking.",
  ];
  return bits.filter(Boolean).join(". ").replace(/\.\./g, ".");
}

export function googleFeed(products: Product[], siteUrl: string, siteName: string, env: Record<string, string | undefined> = process.env): string {
  const items = feedItems(products, env).map((p) => {
    const [image, ...more] = p.images.map((u) => sized(u, 1200, true));
    const coin = categoryOf(p) === "coins";
    const fields: [string, string][] = [
      ["g:id", p.sku],
      ["title", titleOf(p).slice(0, 150)],
      ["description", describeProduct(p).slice(0, 5000)],
      ["link", `${siteUrl}/product/${slugOf(p)}`],
      ["g:image_link", image],
      ...more.slice(0, 10).map((u) => ["g:additional_image_link", u] as [string, string]),
      ["g:availability", "in_stock"],
      // During a sale Google wants the normal price in g:price and the discounted one in g:sale_price.
      ["g:price", `${(p.wasPrice ?? p.price!).toFixed(2)} AUD`],
      ["g:sale_price", p.wasPrice !== undefined ? `${p.price!.toFixed(2)} AUD` : ""],
      ["g:condition", categoryOf(p) === "sealed" ? "new" : "used"],
      ["g:brand", coin ? "" : "Pokémon"],
      ["g:identifier_exists", "no"],
      ["g:google_product_category", coin ? COIN_CATEGORY : GOOGLE_CATEGORY],
      ["g:product_type", [p.type, p.set].filter(Boolean).join(" > ")],
    ];
    const body = fields
      .filter(([, v]) => v)
      .map(([k, v]) => `      <${k}>${esc(v)}</${k}>`)
      .join("\n");
    return `    <item>\n${body}\n    </item>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>${esc(siteName)}</title>
    <link>${esc(siteUrl)}</link>
    <description>${esc(siteName)} products</description>
${items.join("\n")}
  </channel>
</rss>
`;
}
