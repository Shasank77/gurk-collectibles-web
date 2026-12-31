"use client";
import { Icon } from "@/components/Icon";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ADDED_EVENT, CartIcon } from "@/components/cart";

const icon = (d: string) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

const tabs = [
  { href: "/", label: "Home", icon: icon("M3 11 12 4l9 7M5 10v10h14V10") },
  { href: "/shop", label: "Shop", icon: icon("M4 5h7v7H4zM13 5h7v7h-7zM4 14h7v6H4zM13 14h7v6h-7z") },
  { href: "/shop#q", label: "Search", icon: icon("M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14Zm5-2 4 4") },
  { href: "/account", label: "Account", icon: icon("M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0") },
];

/** App-style tab bar on phones (hidden from sm up, where the header nav fits). */
export function PhoneTabBar({ cart }: { cart: boolean }) {
  const path = usePathname();
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href) && !href.includes("#"));
  const cls = (on: boolean) => `flex flex-1 flex-col items-center justify-center gap-0.5 min-h-14 text-[11px] ${on ? "text-brand" : "text-muted"}`;
  return (
    <nav
      aria-label="Main"
      className="sm:hidden fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/90 backdrop-blur-xl pb-[env(safe-area-inset-bottom)] flex"
    >
      {tabs.slice(0, 3).map((t) => (
        <Link prefetch={false} key={t.label} href={t.href} className={cls(active(t.href))} aria-current={active(t.href) ? "page" : undefined}>
          {t.icon}
          {t.label}
        </Link>
      ))}
      {cart && (
        <Link prefetch={false} href="/cart" className={cls(path === "/cart")} aria-current={path === "/cart" ? "page" : undefined}>
          <CartIcon />
          <span aria-hidden="true">Cart</span>
        </Link>
      )}
      <Link prefetch={false} href="/account" className={cls(path.startsWith("/account"))}>
        {tabs[3].icon}
        Account
      </Link>
    </nav>
  );
}

/** Slide-up panel after "Add to cart": what was added, plus Keep shopping / View cart. Hides itself after 5 s. */
export function AddedPanel() {
  const [name, setName] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    const on = (e: Event) => {
      setName((e as CustomEvent<{ name: string }>).detail.name);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setName(null), 5000);
    };
    window.addEventListener(ADDED_EVENT, on);
    return () => window.removeEventListener(ADDED_EVENT, on);
  }, []);
  if (!name) return null;
  return (
    <div
      role="status"
      className="fixed z-50 inset-x-3 bottom-20 sm:bottom-6 sm:left-auto sm:right-6 sm:w-96 rounded-2xl border border-border bg-surface-solid shadow-2xl p-4 space-y-3 animate-[slide-up_.2s_ease-out]"
    >
      <p className="text-sm">
        <span className="text-accent font-semibold">
          <Icon name="check" size={16} className="inline -mt-0.5 mr-1" />
          Added to cart:
        </span> {name}
      </p>
      <div className="flex gap-2">
        <button onClick={() => setName(null)} className="flex-1 rounded-full border border-border px-4 py-2.5 text-sm font-medium hover:border-brand">
          Keep shopping
        </button>
        <Link prefetch={false} href="/cart" className="flex-1 text-center rounded-full bg-brand text-brand-ink px-4 py-2.5 text-sm font-medium">
          View cart
        </Link>
      </div>
    </div>
  );
}

/**
 * Phone-only bar with the price and the buy button, shown once the main buttons (#buy-buttons) scroll out of view,
 * so buying is always one tap away on long product pages.
 */
export function StickyBuy({ price, children }: { price: string; children: React.ReactNode }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const el = document.getElementById("buy-buttons");
    if (!el) return;
    // A scroll check rather than IntersectionObserver: a fast fling can jump the buttons from below the screen to
    // above it without ever "intersecting", which the observer never reports.
    let frame = 0;
    const check = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setShow(el.getBoundingClientRect().bottom < 0));
    };
    check();
    window.addEventListener("scroll", check, { passive: true });
    return () => {
      window.removeEventListener("scroll", check);
      cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <div
      aria-hidden={!show}
      className={`sm:hidden fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 border-t border-border bg-background/95 backdrop-blur-xl px-4 py-2 flex items-center gap-3 transition-transform ${show ? "translate-y-0" : "translate-y-[200%] invisible"}`}
    >
      <span className="text-lg font-semibold tabular-nums">{price}</span>
      <div className="flex-1 flex justify-end [&_button]:py-2.5 [&_a]:py-2.5 [&>span]:hidden [&>*:nth-child(n+2)]:hidden">{children}</div>
    </div>
  );
}
