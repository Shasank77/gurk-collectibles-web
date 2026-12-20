/** "Recently viewed" items, kept in the visitor's own browser (localStorage) only. */
export type Recent = { slug: string; name: string; price: string | null; image?: string };

export const RECENT_KEY = "gc_recent";
export const RECENT_MAX = 12;

/** Parses what's stored, dropping anything malformed. */
export function parseRecent(raw: string | null, max = RECENT_MAX): Recent[] {
  try {
    const v = JSON.parse(raw ?? "[]") as unknown;
    return Array.isArray(v)
      ? v.filter((r): r is Recent => !!r && typeof r === "object" && typeof (r as Recent).slug === "string" && typeof (r as Recent).name === "string").slice(0, max)
      : [];
  } catch {
    return [];
  }
}

/** Puts `item` first (moving it if it was already there) and keeps the list short. */
export function pushRecent(list: Recent[], item: Recent): Recent[] {
  return [item, ...list.filter((r) => r.slug !== item.slug)].slice(0, RECENT_MAX);
}

/** Saved (♡) items first, then recently viewed, one per item, for the empty cart. */
export function leftOffItems(saved: Recent[], recent: Recent[], n = 6): Recent[] {
  const seen = new Set<string>();
  return [...saved, ...recent].filter((r) => {
    if (seen.has(r.slug)) return false;
    seen.add(r.slug);
    return true;
  }).slice(0, n);
}
