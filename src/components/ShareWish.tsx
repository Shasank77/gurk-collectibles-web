"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";

/**
 * "Add to my wish list": lets a fan send this item to whoever buys their presents. Uses the phone's share sheet
 * (Messages, WhatsApp, email...) where there is one, otherwise copies the link.
 */
export function ShareWish({ url, title, price }: { url: string; title: string; price: string | null }) {
  const [done, setDone] = useState("");
  const now = new Date();
  const xmas = now.getMonth() === 10 || (now.getMonth() === 11 && now.getDate() <= 25);
  const text = `On my ${xmas ? "Christmas " : ""}wish list: ${title}${price ? ` (${price})` : ""} from Gurk Collectibles`;

  async function share() {
    // Plain product URL: a query string would bypass the page cache and robots rules.
    const link = url;
    try {
      if (navigator.share) {
        await navigator.share({ title, text, url: link });
        return;
      }
      await navigator.clipboard.writeText(`${text}: ${link}`);
      setDone("Link copied. Paste it to whoever's doing the shopping!");
    } catch (e) {
      // The share sheet was closed: nothing to do.
      if ((e as Error)?.name !== "AbortError") setDone("Couldn't share. Copy the address from your browser instead.");
    }
  }

  return (
    <div className="space-y-1">
      <button onClick={share} className="rounded-full border border-border px-6 py-3 font-medium hover:border-brand">
        <Icon name="gift" size={18} className="inline -mt-0.5 mr-1.5" />
        Send to my wish list
      </button>
      {done && <p className="text-xs text-muted" role="status">{done}</p>}
    </div>
  );
}
