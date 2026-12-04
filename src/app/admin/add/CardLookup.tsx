"use client";

import { useState, useTransition } from "react";
import { lookupCards, type LookupState } from "../actions";
import type { CardHit } from "@/lib/cardLookup";
import { formatAUD } from "@/lib/money";

const input = "w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-base";

/** Search a card (Pokémon TCG API: TCGplayer and Cardmarket prices) and fill the Add form from it. */
export function CardLookup({ onPick }: { onPick: (hit: CardHit) => void }) {
  const [q, setQ] = useState("");
  const [state, setState] = useState<LookupState | null>(null);
  const [pending, start] = useTransition();
  const [picked, setPicked] = useState<string | null>(null);

  const search = () => start(async () => setState(await lookupCards(q)));

  return (
    <div className="space-y-3 rounded-2xl border border-border p-4">
      <p className="text-sm font-medium">Look up a card</p>
      <div className="flex gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              search();
            }
          }}
          className={input}
          placeholder="e.g. charizard ex 223"
          aria-label="Card name and number"
        />
        <button type="button" onClick={search} disabled={pending} className="shrink-0 rounded-full bg-brand text-brand-ink px-4 py-2 text-sm disabled:opacity-60">
          {pending ? "Searching…" : "Search"}
        </button>
      </div>
      {state?.message && <p className={`text-sm ${state.ok ? "text-muted" : "text-brand"}`}>{state.message}</p>}
      {!!state?.hits.length && (
        <ul className="grid gap-2 max-h-[28rem] overflow-y-auto">
          {state.hits.map((h) => (
            <li key={h.id} className={`flex gap-3 rounded-xl border p-2 ${picked === h.id ? "border-brand" : "border-border"}`}>
              {h.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={h.image} alt="" loading="lazy" className="w-16 h-auto rounded" />
              ) : (
                <div className="w-16 aspect-[3/4] rounded bg-surface" />
              )}
              <div className="min-w-0 flex-1 text-sm space-y-1">
                <p className="font-medium leading-snug">{h.name}</p>
                <p className="text-muted text-xs">{[h.set, h.rarity, h.printedTotal ? `${h.number}/${h.printedTotal}` : h.number].filter(Boolean).join(" · ")}</p>
                <p className="text-xs">
                  {h.usd !== null && <>TCGplayer US${h.usd.toFixed(2)} · </>}
                  {h.eur !== null && <>Cardmarket €{h.eur.toFixed(2)} · </>}
                  {h.aud !== null ? <>≈ {formatAUD(h.aud)}</> : "No price data"}
                </p>
                <p className="text-xs space-x-3">
                  {h.tcgplayerUrl && <a href={h.tcgplayerUrl} target="_blank" rel="noreferrer" className="underline">TCGplayer</a>}
                  <a href={h.priceChartingUrl} target="_blank" rel="noreferrer" className="underline">PriceCharting</a>
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPicked(h.id);
                  onPick(h);
                }}
                className="self-center shrink-0 rounded-full border border-border px-3 py-1.5 text-xs hover:border-brand"
              >
                {h.suggested !== null ? `Use · ${formatAUD(h.suggested)}` : "Use"}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted">
        Fills the Item and a suggested price (market + 10%, rounded up to .99). Prices are converted at fixed rates, so check them.
        The official image is added by &quot;Find stock images&quot; after saving.
      </p>
    </div>
  );
}
