import { site } from "@/lib/site";

/** Drive photo IDs as saved by the Apps Script: https://lh3.googleusercontent.com/d/<id> */
const DRIVE = /^https:\/\/lh3\.googleusercontent\.com\/d\/([A-Za-z0-9_-]{20,})(?:=[\w-]*)?$/;
export const IMAGE_WIDTHS = [200, 400, 800, 1200, 1600] as const;
export const isDriveId = (id: string) => /^[A-Za-z0-9_-]{20,}$/.test(id);

/** Official scans from the Pokémon TCG API: `<n>.png` is 245 px wide, `<n>_hires.png` 734 px. */
const PTCG = /^(https:\/\/images\.pokemontcg\.io\/[\w-]+\/[\w-]+?)(_hires)?\.png$/;
/** TCGplayer product photos: `<id>_in_1000x1000.jpg`, with a 200 px `<id>_200w.jpg`. */
const TCGP = /^(https:\/\/tcgplayer-cdn\.tcgplayer\.com\/product\/\d+)(?:_in_1000x1000|_200w)\.jpg$/;

/** Hosts of the official stock images, which the page warms up early (see layout) so card pictures show sooner. */
export const STOCK_IMAGE_HOSTS = ["https://tcgplayer-cdn.tcgplayer.com", "https://images.pokemontcg.io"] as const;

/**
 * Our own Drive photos go through /img/<id> on the site (resized by Google once, then cached by
 * Cloudflare), so visitors never hit Drive directly. Official stock images use the smaller file their
 * host already offers for thumbnails (200 px), and the full file otherwise. Anything else passes through.
 */
export function sized(url: string, width: (typeof IMAGE_WIDTHS)[number], absolute = false): string {
  const m = url.match(DRIVE);
  if (m) {
    const path = `/img/${m[1]}?w=${width}`;
    return absolute ? `${site.url}${path}` : path;
  }
  const small = width <= 200;
  const p = url.match(PTCG);
  if (p) return `${p[1]}${small ? "" : "_hires"}.png`;
  const t = url.match(TCGP);
  if (t) return `${t[1]}${small ? "_200w" : "_in_1000x1000"}.jpg`;
  return url;
}

/**
 * srcset for a product card, so the browser picks the smallest file that is still sharp on that screen.
 * Undefined when the host has only one size.
 */
export function cardSrcSet(url: string): string | undefined {
  if (DRIVE.test(url)) return [400, 800].map((w) => `${sized(url, w as 400 | 800)} ${w}w`).join(", ");
  if (PTCG.test(url)) return `${sized(url, 200)} 245w, ${sized(url, 400)} 734w`;
  if (TCGP.test(url)) return `${sized(url, 200)} 200w, ${sized(url, 400)} 1000w`;
  return undefined;
}

/** How wide a card shows in the product grid (2, 3 or 4 columns in a 1152 px page). */
export const CARD_SIZES = "(min-width: 1024px) 270px, (min-width: 640px) 31vw, 46vw";

/** Nearest allowed width at or above the request, so the cache only holds a few sizes. */
export function snapWidth(w: number): (typeof IMAGE_WIDTHS)[number] {
  return IMAGE_WIDTHS.find((x) => x >= w) ?? 1600;
}

/**
 * Product images for the sitemap (Google Images), at the size the product page shows: absolute URLs, at most 5,
 * with "&" escaped because Next writes these into the XML as they are.
 */
export function sitemapImages(urls: string[]): string[] {
  return urls.slice(0, 5).map((u) => sized(u, 1200, true).replace(/&/g, "&amp;"));
}
