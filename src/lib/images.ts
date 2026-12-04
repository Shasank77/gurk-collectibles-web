import { site } from "@/lib/site";

/** Drive photo IDs as saved by the Apps Script: https://lh3.googleusercontent.com/d/<id> */
const DRIVE = /^https:\/\/lh3\.googleusercontent\.com\/d\/([A-Za-z0-9_-]{20,})(?:=[\w-]*)?$/;
export const IMAGE_WIDTHS = [200, 400, 800, 1200, 1600] as const;
export const isDriveId = (id: string) => /^[A-Za-z0-9_-]{20,}$/.test(id);

/**
 * Our own Drive photos go through /img/<id> on the site (resized by Google once, then cached by
 * Cloudflare), so visitors never hit Drive directly. Other images (official card scans) pass through.
 */
export function sized(url: string, width: (typeof IMAGE_WIDTHS)[number], absolute = false): string {
  const m = url.match(DRIVE);
  if (!m) return url;
  const path = `/img/${m[1]}?w=${width}`;
  return absolute ? `${site.url}${path}` : path;
}

/** Nearest allowed width at or above the request, so the cache only holds a few sizes. */
export function snapWidth(w: number): (typeof IMAGE_WIDTHS)[number] {
  return IMAGE_WIDTHS.find((x) => x >= w) ?? 1600;
}
