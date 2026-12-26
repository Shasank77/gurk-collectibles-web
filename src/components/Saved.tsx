"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { parseRecent, type Recent } from "@/lib/recent";
import { skuFromPath } from "@/lib/analytics";
import { track } from "@/components/Analytics";

/** Saved items (the ♡ button), kept in the visitor's own browser only: no account needed. */
export const SAVED_KEY = "gc_saved";
const KEY = SAVED_KEY;
const EVENT = "gc-saved-change";
const MAX = 60;

function read(): Recent[] {
  try {
    return parseRecent(localStorage.getItem(KEY), MAX);
  } catch {
    return [];
  }
}

function write(list: Recent[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
  } catch {
    // storage blocked: saving just won't stick
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

let snap = "[]";
function getSnapshot() {
  try {
    const next = localStorage.getItem(KEY) ?? "[]";
    if (next !== snap) snap = next;
  } catch {
    // keep the last snapshot
  }
  return snap;
}

function useSaved(): Recent[] {
  return parseRecent(useSyncExternalStore(subscribe, getSnapshot, () => "[]"), MAX);
}

/** Heart toggle. `overlay` is the small round version that sits on a product card photo. */
export function SaveHeart({ item, overlay = false }: { item: Recent; overlay?: boolean }) {
  const saved = useSaved().some((s) => s.slug === item.slug);
  function toggle(e: React.MouseEvent) {
    e.preventDefault();
    const list = read();
    write(saved ? list.filter((s) => s.slug !== item.slug) : [item, ...list.filter((s) => s.slug !== item.slug)]);
    track(saved ? "unsave" : "save", { s: skuFromPath(`/product/${item.slug}`) });
  }
  const label = saved ? `Remove ${item.name} from saved items` : `Save ${item.name}`;
  const heart = (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8">
      <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" />
    </svg>
  );
  if (overlay) {
    return (
      <button
        type="button"
        onClick={toggle}
        aria-label={label}
        aria-pressed={saved}
        className={`absolute top-2 right-2 z-10 grid place-items-center w-11 h-11 rounded-full bg-black/55 backdrop-blur ${saved ? "text-pink-400" : "text-white"}`}
      >
        {heart}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={saved}
      className={`inline-flex items-center gap-2 rounded-full border px-6 py-3 font-medium ${saved ? "border-pink-400 text-pink-400" : "border-border hover:border-brand"}`}
    >
      {heart}
      {saved ? "Saved" : "Save"}
    </button>
  );
}

/** The /saved page body. */
export function SavedList() {
  const list = useSaved();
  if (!list.length) {
    return (
      <p className="text-muted">
        Nothing saved yet. Tap the ♡ on any card to keep it here.{" "}
        <Link prefetch={false} href="/shop" className="text-brand underline">Browse the shop</Link>
      </p>
    );
  }
  return (
    <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
      {list.map((s) => (
        <li key={s.slug} className="relative glass rounded-2xl p-3 flex flex-col gap-2">
          <Link prefetch={false} href={`/product/${s.slug}`} className="flex flex-col gap-2">
            {s.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={s.image} alt="" width={200} height={267} loading="lazy" className="w-full aspect-[3/4] object-contain card-stage rounded-lg" />
            ) : (
              <span className="w-full aspect-[3/4] rounded-lg card-stage" />
            )}
            <span className="font-medium leading-snug break-words">{s.name}</span>
            {s.price && <span className="text-sm text-accent font-semibold">{s.price}</span>}
          </Link>
          <SaveHeart item={s} overlay />
        </li>
      ))}
    </ul>
  );
}

/** "Saved (3)" link for the footer and account page; hidden until something is saved. */
export function SavedLink({ className = "" }: { className?: string }) {
  const n = useSaved().length;
  if (!n) return null;
  return (
    <Link prefetch={false} href="/saved" className={className}>
      ♡ Saved items ({n})
    </Link>
  );
}
