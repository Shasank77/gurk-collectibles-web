"use client";

import { useState } from "react";

/**
 * "Know a collector?": shares the shop's home page (never the order) with the phone's share sheet,
 * or copies the link where there isn't one.
 */
export function ShareShop({ url }: { url: string }) {
  const [done, setDone] = useState("");
  const text = "Pokémon cards and sealed product, posted from Grafton NSW: Gurk Collectibles";

  async function share() {
    try {
      if (navigator.share) {
        await navigator.share({ title: "Gurk Collectibles", text, url });
        return;
      }
      await navigator.clipboard.writeText(`${text} ${url}`);
      setDone("Link copied. Send it to a collector friend!");
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") setDone("Couldn't share. Copy the shop address from your browser instead.");
    }
  }

  return (
    <div className="space-y-1">
      <button onClick={share} className="rounded-full border border-border px-5 py-2.5 text-sm font-medium hover:border-brand">
        Share the shop
      </button>
      {done && <p className="text-xs text-muted" role="status">{done}</p>}
    </div>
  );
}
