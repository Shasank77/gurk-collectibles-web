"use client";

import { useState } from "react";
import { sized } from "@/lib/images";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Product photos with a Front / Back / Label switcher. The main photo keeps a fixed 3:4 box so the
 * page doesn't jump while it loads; it loads first, thumbnails lazily.
 */
export function Gallery({ images, labels, alt }: { images: string[]; labels: string[]; alt: string }) {
  const [active, setActive] = useState(0);
  const main = images[active] ?? images[0];
  const label = labels[active] ?? `photo ${active + 1}`;
  return (
    <div className="space-y-3">
      <a href={sized(main, 1600)} target="_blank" rel="noreferrer" className="block" aria-label={`Open the ${label} photo full size`}>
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
    </div>
  );
}
