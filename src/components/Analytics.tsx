"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import type { EventType } from "@/lib/analytics";

/** Set on /admin/visitors so the owner's own browsing isn't counted. */
export const NO_TRACK_KEY = "gc_notrack";

function off(): boolean {
  try {
    return localStorage.getItem(NO_TRACK_KEY) === "1" || navigator.webdriver === true;
  } catch {
    return false;
  }
}

/** Send one event to /api/track (see src/lib/analytics.ts). Fire and forget: never throws, never blocks. */
export function track(t: EventType, extra: { s?: string; r?: string; q?: string } = {}) {
  if (typeof window === "undefined" || off()) return;
  const body = JSON.stringify({ t, p: location.pathname + location.search, ...extra });
  try {
    if (navigator.sendBeacon?.("/api/track", body)) return;
  } catch {
    // fall through to fetch
  }
  fetch("/api/track", { method: "POST", body, keepalive: true }).catch(() => undefined);
}

/** Counts a page view on every page change. The first one carries the referrer, so we know where the visit came from. */
export function PageViews() {
  const path = usePathname();
  const first = useRef(true);
  useEffect(() => {
    if (path.startsWith("/admin")) return;
    const q = new URLSearchParams(location.search).get("q") ?? undefined;
    track("view", first.current ? { r: document.referrer, q } : { q });
    first.current = false;
  }, [path]);
  return null;
}
