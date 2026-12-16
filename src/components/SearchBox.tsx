"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

type Hit = { slug: string; name: string; detail: string; price: string; image: string | null };

/**
 * The shop search input with results as you type (from 2 letters, after a short pause). Enter or the Search button
 * still submits the form as before, so it works without JavaScript too. Opening /shop#q (the phone Search tab)
 * focuses the shop page's box. The header has its own copy (id "header-q") on every page.
 */
export function SearchBox({
  defaultValue,
  id = "q",
  className = "relative flex-1 basis-full sm:basis-0 min-w-48",
}: {
  defaultValue: string;
  id?: string;
  className?: string;
}) {
  const [q, setQ] = useState(defaultValue);
  const [hits, setHits] = useState<{ q: string; total: number; items: Hit[] } | null>(null);
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(-1);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();

  useEffect(() => {
    if (window.location.hash === `#${id}`) input.current?.focus();
  }, [id]);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const ctl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: ctl.signal })
        .then((r) => r.json() as Promise<{ q: string; total: number; items: Hit[] }>)
        .then((h) => {
          setHits(h);
          setCursor(-1);
        })
        .catch(() => {});
    }, 200);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [q]);

  useEffect(() => {
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const show = open && q.trim().length >= 2 && hits !== null && hits.q === q.trim();
  const items = show ? hits.items : [];

  function onKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!show) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const n = items.length;
      if (n) setCursor((c) => (e.key === "ArrowDown" ? (c + 1) % n : (c - 1 + n) % n));
    } else if (e.key === "Enter" && cursor >= 0 && items[cursor]) {
      e.preventDefault();
      window.location.href = `/product/${items[cursor].slug}`;
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div ref={box} className={className}>
      <input
        ref={input}
        id={id}
        name="q"
        type="search"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKey}
        autoComplete="off"
        placeholder="Search: Charizard, 151, PSA…"
        aria-label="Search the shop"
        role="combobox"
        aria-expanded={show}
        aria-controls={listId}
        aria-activedescendant={cursor >= 0 ? `${listId}-${cursor}` : undefined}
        className="w-full rounded-full border border-border bg-surface px-4 py-2 text-base"
      />
      {show && (
        <div className="absolute z-40 left-0 right-0 sm:right-auto sm:min-w-[26rem] mt-2 rounded-2xl border border-border bg-surface-solid shadow-2xl overflow-hidden">
          {items.length === 0 ? (
            <p className="px-4 py-3 text-sm text-muted">No matches for &ldquo;{q.trim()}&rdquo; yet. Press Search for ideas.</p>
          ) : (
            <ul id={listId} role="listbox" aria-label="Matching items">
              {items.map((h, i) => (
                <li key={h.slug} id={`${listId}-${i}`} role="option" aria-selected={i === cursor}>
                  <Link
                    prefetch={false}
                    href={`/product/${h.slug}`}
                    className={`flex items-center gap-3 px-3 py-2 hover:bg-surface ${i === cursor ? "bg-surface" : ""}`}
                  >
                    {h.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={h.image} alt="" width={32} height={44} className="w-8 h-11 object-contain rounded" />
                    ) : (
                      <span className="w-8 h-11 rounded bg-surface" />
                    )}
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-medium leading-snug break-words">{h.name}</span>
                      <span className="block text-xs text-muted break-words">{h.detail}</span>
                    </span>
                    <span className="shrink-0 whitespace-nowrap text-sm tabular-nums">{h.price}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {hits.total > items.length && (
            <button type="submit" className="w-full border-t border-border px-4 py-2.5 text-sm text-brand font-medium text-left">
              See all {hits.total} results →
            </button>
          )}
        </div>
      )}
    </div>
  );
}
