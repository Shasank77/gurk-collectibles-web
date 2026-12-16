"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * A swipe row with ‹ › buttons from tablet width up, so mouse users can move it too.
 * The far edge fades out while there's more to see, instead of cutting a card in half.
 */
export function ScrollArrows({ className, children, label }: { className: string; children: React.ReactNode; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setAtStart(el.scrollLeft <= 4);
    setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    update();
    const el = ref.current;
    if (!el) return;
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [update]);

  const move = (dir: 1 | -1) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  };

  const fade =
    atStart && atEnd
      ? undefined
      : `linear-gradient(to right, ${atStart ? "black" : "transparent"}, black 4rem, black calc(100% - 4rem), ${atEnd ? "black" : "transparent"})`;
  const button =
    "hidden sm:grid absolute top-1/2 -translate-y-1/2 z-10 h-10 w-10 place-items-center rounded-full glass text-lg shadow-lg hover:border-brand disabled:opacity-0 transition-opacity";

  return (
    <div className="relative">
      <div
        ref={ref}
        role="region"
        aria-label={label}
        className={className}
        style={{ maskImage: fade, WebkitMaskImage: fade }}
      >
        {children}
      </div>
      <button type="button" aria-label="Scroll back" onClick={() => move(-1)} disabled={atStart} className={`${button} -left-5`}>
        ‹
      </button>
      <button type="button" aria-label="Scroll forward" onClick={() => move(1)} disabled={atEnd} className={`${button} -right-5`}>
        ›
      </button>
    </div>
  );
}
