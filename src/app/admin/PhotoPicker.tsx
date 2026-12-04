"use client";

import { useState } from "react";

/** A photo already saved in Drive (url) or a new one picked on this device (data). */
export type PickedPhoto =
  | { key: string; url: string }
  | { key: string; name: string; mimeType: string; data: string; preview: string };

export const MAX_PHOTOS = 5;
const MAX_EDGE = 1600;

let seq = 0;
const nextKey = () => `p${Date.now()}-${seq++}`;

export const fromUrls = (urls: string[]): PickedPhoto[] => urls.slice(0, MAX_PHOTOS).map((url) => ({ key: nextKey(), url }));

/** What the server action receives, in order: { url } to keep, or { name, mimeType, data } to upload. */
export const toPayload = (photos: PickedPhoto[]) =>
  JSON.stringify(photos.map((p) => ("url" in p ? { url: p.url } : { name: p.name, mimeType: p.mimeType, data: p.data })));

/** Shrinks a phone photo to at most 1600px on the long edge as JPEG, so uploads stay small. */
async function resize(file: File): Promise<PickedPhoto> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
  return { key: nextKey(), name: file.name.replace(/\.\w+$/, ".jpg"), mimeType: "image/jpeg", data: dataUrl.split(",")[1], preview: dataUrl };
}

const small = "rounded bg-black/60 text-white text-xs px-1.5 py-0.5 disabled:opacity-30";

/** Up to 5 photos: add from camera or library, remove, and reorder. The first one is the main photo. */
export function PhotoPicker({
  photos,
  onChange,
  onBusy,
}: {
  photos: PickedPhoto[];
  onChange: (next: PickedPhoto[]) => void;
  onBusy?: (busy: boolean) => void;
}) {
  const [busy, setBusy] = useState(false);
  const room = MAX_PHOTOS - photos.length;

  async function onFiles(input: HTMLInputElement) {
    const files = [...(input.files ?? [])].slice(0, room);
    input.value = "";
    if (!files.length) return;
    setBusy(true);
    onBusy?.(true);
    try {
      const resized = await Promise.all(files.map(resize));
      onChange([...photos, ...resized].slice(0, MAX_PHOTOS));
    } finally {
      setBusy(false);
      onBusy?.(false);
    }
  }

  function move(i: number, by: number) {
    const next = [...photos];
    const [p] = next.splice(i, 1);
    next.splice(i + by, 0, p);
    onChange(next);
  }

  return (
    <div className="space-y-2">
      <span className="text-sm font-medium">
        Photos ({photos.length} of {MAX_PHOTOS}): front, back, label close-ups. The first is the main photo.
      </span>
      {room > 0 ? (
        <input
          type="file"
          accept="image/*"
          multiple
          onChange={(e) => onFiles(e.currentTarget)}
          className="block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-brand file:px-4 file:py-2 file:text-brand-ink"
        />
      ) : (
        <p className="text-xs text-muted">That&apos;s the limit of 5. Remove one to add another.</p>
      )}
      {busy && <p className="text-sm text-muted">Preparing photos…</p>}
      {photos.length > 0 && (
        <ol className="grid grid-cols-3 sm:grid-cols-5 gap-2">
          {photos.map((p, i) => (
            <li key={p.key} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={"url" in p ? p.url : p.preview} alt={`Photo ${i + 1}`} className="aspect-square w-full object-cover rounded border border-border" />
              {i === 0 && <span className="absolute top-1 left-1 rounded bg-brand text-brand-ink text-[10px] px-1">Main</span>}
              <button type="button" onClick={() => onChange(photos.filter((_, j) => j !== i))} className={`absolute top-1 right-1 ${small}`} aria-label={`Remove photo ${i + 1}`}>
                ✕
              </button>
              <div className="absolute bottom-1 inset-x-1 flex justify-between">
                <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className={small} aria-label={`Move photo ${i + 1} earlier`}>
                  ←
                </button>
                <button type="button" disabled={i === photos.length - 1} onClick={() => move(i, 1)} className={small} aria-label={`Move photo ${i + 1} later`}>
                  →
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
