"use client";

import { useActionState, useEffect, useState } from "react";
import { addListing, type AddState } from "../actions";
import { ebayFee, ebayTakeHome } from "@/lib/inventory/fees";
import { formatAUD } from "@/lib/money";

type Photo = { name: string; mimeType: string; data: string; preview: string };

const input = "w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-base";
const MAX_EDGE = 1600;

/** Shrinks a phone photo to at most 1600px on the long edge as JPEG, so uploads stay small. */
async function resize(file: File): Promise<Photo> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
  return { name: file.name.replace(/\.\w+$/, ".jpg"), mimeType: "image/jpeg", data: dataUrl.split(",")[1], preview: dataUrl };
}

export function AddForm() {
  const [state, action, pending] = useActionState(addListing, { ok: false, message: "" } as AddState);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [busy, setBusy] = useState(false);
  const [price, setPrice] = useState("");
  const [formKey, setFormKey] = useState(0);
  const priceNum = Number(price);

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    try {
      const resized = await Promise.all([...files].slice(0, 8 - photos.length).map(resize));
      setPhotos((p) => [...p, ...resized].slice(0, 8));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    // Clear the form after a successful add, ready for the next item.
    if (!state.ok) return;
    setPhotos([]);
    setPrice("");
    setFormKey((k) => k + 1);
  }, [state]);

  return (
    <form key={formKey} action={action} className="space-y-4 max-w-xl">
      {state.message && (
        <p className={`rounded-lg border p-3 text-sm ${state.ok ? "border-border bg-surface" : "border-brand"}`}>{state.message}</p>
      )}

      <label className="block space-y-1">
        <span className="text-sm font-medium">Item</span>
        <input name="item" required className={input} placeholder="Charizard ex (Obsidian Flames, Special Illustration Rare • 223/197)" />
        <span className="text-xs text-muted">Name, then set, rarity • number in brackets, as in Collectr (rule L1).</span>
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1">
          <span className="text-sm font-medium">Type</span>
          <select name="type" className={input} defaultValue="Pokémon card">
            <option>Pokémon card</option>
            <option>Pokémon sealed</option>
            <option>Coin</option>
            <option>Lot</option>
          </select>
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-medium">Condition / grade</span>
          <input name="condition" className={input} placeholder="Near Mint, PSA 10, Sealed" />
        </label>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1">
          <span className="text-sm font-medium">List price (incl. GST)</span>
          <input name="listPrice" inputMode="decimal" className={input} value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0.00" />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-medium">What you paid</span>
          <input name="cost" inputMode="decimal" className={input} placeholder="0.00" />
        </label>
      </div>
      {priceNum > 0 && (
        <p className="text-sm text-muted">
          On eBay: fee {formatAUD(ebayFee(priceNum))}, you keep about {formatAUD(ebayTakeHome(priceNum))} before postage.
        </p>
      )}

      <fieldset className="space-y-1">
        <legend className="text-sm font-medium">Status</legend>
        <div className="flex gap-4 text-sm">
          <label className="flex items-center gap-2"><input type="radio" name="status" value="In stock" defaultChecked /> In stock</label>
          <label className="flex items-center gap-2"><input type="radio" name="status" value="Listed" /> Listed on eBay</label>
        </div>
      </fieldset>

      <div className="space-y-2">
        <span className="text-sm font-medium">Photos (front, back, label close-ups)</span>
        <input
          type="file"
          accept="image/*"
          multiple
          capture="environment"
          onChange={(e) => onFiles(e.target.files)}
          className="block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-brand file:px-4 file:py-2 file:text-brand-ink"
        />
        {busy && <p className="text-sm text-muted">Preparing photos…</p>}
        {photos.length > 0 && (
          <div className="grid grid-cols-4 gap-2">
            {photos.map((p, i) => (
              <button key={i} type="button" onClick={() => setPhotos((ps) => ps.filter((_, j) => j !== i))} className="relative" aria-label="Remove photo">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.preview} alt="" className="aspect-square object-cover rounded" />
                <span className="absolute top-1 right-1 bg-black/60 text-white text-xs rounded px-1">✕</span>
              </button>
            ))}
          </div>
        )}
        <input type="hidden" name="photos" value={JSON.stringify(photos.map((p) => ({ name: p.name, mimeType: p.mimeType, data: p.data })))} />
      </div>

      <label className="block space-y-1">
        <span className="text-sm font-medium">Notes (private)</span>
        <textarea name="notes" rows={2} className={input} />
      </label>

      <button disabled={pending || busy} className="w-full sm:w-auto rounded-full bg-brand text-brand-ink px-6 py-3 font-medium disabled:opacity-60">
        {pending ? "Saving to the Sheet…" : "Add to the Sheet"}
      </button>
    </form>
  );
}
