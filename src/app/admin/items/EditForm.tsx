"use client";

import { useActionState, useEffect, useState } from "react";
import { editListing, type EditState } from "../actions";
import { ConditionField } from "../ConditionField";
import { PhotoPicker, fromUrls, toPayload, type PickedPhoto } from "../PhotoPicker";

const input = "w-full rounded-lg border border-border bg-background px-3 py-2 text-base";

type Props = { sku: string; item: string; condition: string; description: string; photos: string[] };

/** Edit name, condition, public description and photos of one item. */
export function EditForm({ sku, item, condition, description, photos: urls }: Props) {
  const [state, action, pending] = useActionState(editListing, { ok: false, message: "" } as EditState);
  const [photos, setPhotos] = useState<PickedPhoto[]>(() => fromUrls(urls));
  const [busy, setBusy] = useState(false);

  // After a save, new uploads have become Drive URLs: hold those so a second save doesn't upload again.
  useEffect(() => {
    if (state.ok && state.photos) setPhotos(fromUrls(state.photos));
  }, [state]);

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="sku" value={sku} />
      <label className="block space-y-1 text-sm">
        <span className="block text-muted">Item name</span>
        <input name="item" defaultValue={item} required className={input} />
      </label>
      <div className="block space-y-1 text-sm">
        <span className="block text-muted">Condition / grade</span>
        <ConditionField defaultValue={condition} className={input} />
      </div>
      <label className="block space-y-1 text-sm">
        <span className="block text-muted">Description (shown on the website)</span>
        <textarea name="description" defaultValue={description} rows={3} className={input} />
      </label>
      <PhotoPicker photos={photos} onChange={setPhotos} onBusy={setBusy} />
      <input type="hidden" name="photos" value={toPayload(photos)} />
      <div className="flex items-center gap-3">
        <button disabled={pending || busy} className="rounded-full bg-brand text-brand-ink px-4 py-2 text-sm disabled:opacity-60">
          {pending ? "Saving…" : "Save changes"}
        </button>
        {state.message && <span className={`text-sm ${state.ok ? "text-muted" : "text-brand"}`}>{state.message}</span>}
      </div>
    </form>
  );
}
