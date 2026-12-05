"use client";

import { useActionState, useEffect, useState } from "react";
import { addListing, type AddState } from "../actions";
import { PhotoPicker, toPayload, type PickedPhoto } from "../PhotoPicker";
import { ebayFee, ebayTakeHome } from "@/lib/inventory/fees";
import { formatAUD } from "@/lib/money";
import { CardLookup } from "./CardLookup";
import { ConditionField } from "../ConditionField";

const input = "w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-base";

export function AddForm() {
  const [state, action, pending] = useActionState(addListing, { ok: false, message: "" } as AddState);
  const [photos, setPhotos] = useState<PickedPhoto[]>([]);
  const [busy, setBusy] = useState(false);
  const [price, setPrice] = useState("");
  const [item, setItem] = useState("");
  const [type, setType] = useState("Pokémon card");
  const [formKey, setFormKey] = useState(0);
  const priceNum = Number(price);

  useEffect(() => {
    // Clear the form after a successful add, ready for the next item.
    if (!state.ok) return;
    setPhotos([]);
    setPrice("");
    setItem("");
    setType("Pokémon card");
    setFormKey((k) => k + 1);
  }, [state]);

  return (
    <form key={formKey} action={action} className="space-y-4 max-w-xl">
      {state.message && (
        <p className={`rounded-lg border p-3 text-sm ${state.ok ? "border-border bg-surface" : "border-brand"}`}>{state.message}</p>
      )}

      <CardLookup
        onPick={(h) => {
          setItem(h.item);
          setType("Pokémon card");
          if (h.suggested !== null) setPrice(h.suggested.toFixed(2));
        }}
      />

      <label className="block space-y-1">
        <span className="text-sm font-medium">Item</span>
        <input name="item" required value={item} onChange={(e) => setItem(e.target.value)} className={input} placeholder="Charizard ex (Obsidian Flames, Special Illustration Rare • 223/197)" />
        <span className="text-xs text-muted">Name, then set, rarity • number in brackets, as in Collectr (rule L1).</span>
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1">
          <span className="text-sm font-medium">Type</span>
          <select name="type" className={input} value={type} onChange={(e) => setType(e.target.value)}>
            <option>Pokémon card</option>
            <option>Pokémon sealed</option>
            <option>Coin</option>
            <option>Lot</option>
          </select>
        </label>
        <div className="col-span-2 block space-y-1">
          <span className="text-sm font-medium">Condition / grade</span>
          <ConditionField key={type} defaultValue={type === "Pokémon sealed" ? "Sealed" : ""} className={input} />
        </div>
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
        <PhotoPicker photos={photos} onChange={setPhotos} onBusy={setBusy} />
        <input type="hidden" name="photos" value={toPayload(photos)} />
      </div>

      <label className="block space-y-1">
        <span className="text-sm font-medium">Description (shown on the website)</span>
        <textarea name="description" rows={3} className={input} placeholder="Centring, corners, any marks. Sealed: shrink wrap condition." />
      </label>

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
