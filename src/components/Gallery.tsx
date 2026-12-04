"use client";

import { useState } from "react";

/** Main photo plus up to 4 thumbnails; tapping a thumbnail shows it large. */
export function Gallery({ images, alt }: { images: string[]; alt: string }) {
  const [active, setActive] = useState(0);
  const main = images[active] ?? images[0];
  return (
    <div className="space-y-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={main} alt={`${alt}, photo ${active + 1} of ${images.length}`} className="w-full aspect-[3/4] object-contain card-stage rounded-lg" />
      {images.length > 1 && (
        <div className="grid grid-cols-5 gap-2">
          {images.map((src, i) => (
            <button
              key={src}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`Show photo ${i + 1}`}
              aria-current={i === active}
              className={`rounded border ${i === active ? "border-brand" : "border-border"}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" loading="lazy" className="aspect-square w-full object-contain card-stage rounded" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
