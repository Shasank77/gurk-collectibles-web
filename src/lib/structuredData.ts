import type { Product } from "@/lib/catalogue";
import { productUrl } from "@/lib/catalogue";
import { site } from "@/lib/site";

/**
 * JSON for a <script type="application/ld+json"> tag. Escapes "<" so text from the Sheet can't end the tag
 * early (same rule as the product page markup).
 */
export function ldJson(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

/** Absolute URL for a site path ("/shop" -> "https://gurkcollectibles.com.au/shop"). Full URLs pass through. */
export const absolute = (href: string) => (/^https?:\/\//.test(href) ? href : `${site.url}${href.startsWith("/") ? "" : "/"}${href}`);

/**
 * BreadcrumbList for Google's neater result titles ("gurkcollectibles.com.au › Shop › Sealed").
 * Every step needs an address; the last step (the page itself) uses `pageUrl`.
 */
export function breadcrumbList(trail: { label: string; href?: string }[], pageUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((t, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: t.label,
      item: absolute(t.href ?? pageUrl),
    })),
  };
}

/** ItemList of product pages for a category or set grid. Capped, since Google reads only the first few dozen. */
export function productItemList(name: string, products: Product[], max = 30) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    numberOfItems: products.length,
    itemListElement: products.slice(0, max).map((p, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: productUrl(p),
      name: [p.name, p.number].filter(Boolean).join(" "),
    })),
  };
}

/**
 * Site-wide WebSite markup with a search box. Google can show "Search gurkcollectibles.com.au" under the
 * home page result, and links the site name to the store's details on the home page.
 */
export function websiteMarkup() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${site.url}/#website`,
    name: site.name,
    url: site.url,
    inLanguage: "en-AU",
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${site.url}/shop?q={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  };
}

/** A valid YYYY-MM-DD Listed date as lastModified; nothing when the Sheet has none (Google then ignores it). */
export function lastModified(listed: string | undefined): { lastModified?: string } {
  return listed && /^\d{4}-\d{2}-\d{2}$/.test(listed) && !Number.isNaN(Date.parse(listed)) ? { lastModified: listed } : {};
}
