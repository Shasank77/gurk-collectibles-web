"use client";

import { useEffect, useState } from "react";
import { RECENT_KEY, parseRecent, pushRecent, type Recent } from "@/lib/recent";

/**
 * Items this visitor looked at before, so they can get back to the one they were weighing up. Stored only in
 * their browser; the page itself stays the same for everyone (edge cache friendly).
 */
export function RecentlyViewed({ current }: { current: Recent }) {
  const [items, setItems] = useState<Recent[]>([]);

  useEffect(() => {
    let list: Recent[] = [];
    try {
      list = parseRecent(localStorage.getItem(RECENT_KEY));
      localStorage.setItem(RECENT_KEY, JSON.stringify(pushRecent(list, current)));
    } catch {
      // private mode or storage blocked: just don't show the row
    }
    setItems(list.filter((r) => r.slug !== current.slug).slice(0, 6));
  }, [current]);

  if (!items.length) return null;
  return (
    <section className="space-y-3 pt-6">
      <h2 className="text-xl font-bold">Recently viewed</h2>
      <ul className="flex gap-3 overflow-x-auto pb-2 [scrollbar-width:thin]">
        {items.map((r) => (
          <li key={r.slug} className="w-32 shrink-0">
            <a href={`/product/${r.slug}`} className="block space-y-1 group">
              <span className="block aspect-[3/4] rounded-lg border border-border bg-surface overflow-hidden">
                {r.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.image} alt="" loading="lazy" className="w-full h-full object-contain" />
                )}
              </span>
              <span className="block text-xs leading-snug line-clamp-2 group-hover:underline">{r.name}</span>
              {r.price && <span className="block text-xs text-muted">{r.price}</span>}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
