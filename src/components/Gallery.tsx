"use client";

import { useEffect, useState } from "react";
import { sized } from "@/lib/images";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Product photos with a Front / Back / Label switcher. The main photo keeps a fixed 3:4 box so the
 * page doesn't jump while it loads; it loads first, thumbnails lazily.
 */
export function Gallery({ images, labels, alt }: { images: string[]; labels: string[]; alt: string }) {
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const main = images[active] ?? images[0];
  const label = labels[active] ?? `photo ${active + 1}`;
  return (
    <div className="space-y-3">
      <a
        href={sized(main, 1600)}
        onClick={(e) => {
          e.preventDefault();
          setOpen(true);
        }}
        className="block cursor-zoom-in"
        aria-label={`Open the ${label} photo full screen`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={sized(main, 1200)}
          alt={`${alt}, ${label}`}
          width={600}
          height={800}
          fetchPriority="high"
          decoding="async"
          className="w-full h-auto aspect-[3/4] object-contain card-stage rounded-lg"
        />
      </a>
      {images.length > 1 && (
        <div role="tablist" aria-label="Photos" className="grid grid-cols-5 gap-2">
          {images.map((src, i) => (
            <button
              key={src}
              type="button"
              role="tab"
              onClick={() => setActive(i)}
              aria-selected={i === active}
              aria-label={`Show ${labels[i] ?? `photo ${i + 1}`}`}
              className={`rounded-lg border p-0.5 text-[10px] leading-tight text-muted ${i === active ? "border-brand text-foreground" : "border-border"}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={sized(src, 200)} alt="" width={120} height={120} loading="lazy" decoding="async" className="aspect-square w-full object-contain card-stage rounded" />
              <span className="block truncate py-0.5">{cap(labels[i] ?? `Photo ${i + 1}`)}</span>
            </button>
          ))}
        </div>
      )}
      <p className="text-xs text-muted text-center">Tap the photo to zoom and check condition.</p>
      {open && <Lightbox images={images} labels={labels} alt={alt} start={active} onClose={(i) => { setActive(i); setOpen(false); }} />}
    </div>
  );
}

/**
 * Full-screen photo viewer. Tap (or click) zooms 2.5x at that spot so corners, edges and surface can be checked;
 * tap again to zoom out. Arrows, swipe or the arrow keys move between photos; Escape or ✕ closes.
 */
function Lightbox({ images, labels, alt, start, onClose }: { images: string[]; labels: string[]; alt: string; start: number; onClose: (i: number) => void }) {
  const [i, setI] = useState(start);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const [touchX, setTouchX] = useState<number | null>(null);
  const n = images.length;
  const go = (d: number) => {
    setZoom(null);
    setI((v) => (v + d + n) % n);
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose(i);
      if (e.key === "ArrowRight" && n > 1) go(1);
      if (e.key === "ArrowLeft" && n > 1) go(-1);
    };
    document.addEventListener("keydown", key);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", key);
      document.body.style.overflow = overflow;
    };
  });
  const label = labels[i] ?? `photo ${i + 1}`;
  const btn = "grid place-items-center w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white text-xl";
  return (
    <div role="dialog" aria-modal="true" aria-label={`${alt}, ${label}`} className="fixed inset-0 z-[60] bg-black flex flex-col">
      <div className="flex items-center justify-between p-3 text-white text-sm">
        <span>
          {cap(label)}
          {n > 1 && <span className="text-white/60"> · {i + 1} of {n}</span>}
        </span>
        <button type="button" onClick={() => onClose(i)} className={btn} aria-label="Close" autoFocus>
          ✕
        </button>
      </div>
      <div
        className="relative flex-1 overflow-hidden"
        onTouchStart={(e) => setTouchX(e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX === null || zoom || n < 2) return;
          const dx = e.changedTouches[0].clientX - touchX;
          if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
          setTouchX(null);
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={sized(images[i], 1600)}
          alt={`${alt}, ${label}`}
          onClick={(e) => {
            if (zoom) return setZoom(null);
            const r = e.currentTarget.getBoundingClientRect();
            setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
          }}
          style={zoom ? { transform: "scale(2.5)", transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
          className={`absolute inset-0 w-full h-full object-contain transition-transform duration-200 ${zoom ? "cursor-zoom-out" : "cursor-zoom-in"}`}
        />
      </div>
      <div className="flex items-center justify-center gap-6 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-white/70 text-xs">
        {n > 1 && (
          <button type="button" onClick={() => go(-1)} className={btn} aria-label="Previous photo">
            ‹
          </button>
        )}
        <span>{zoom ? "Tap to zoom out" : "Tap to zoom in"}</span>
        {n > 1 && (
          <button type="button" onClick={() => go(1)} className={btn} aria-label="Next photo">
            ›
          </button>
        )}
      </div>
    </div>
  );
}
