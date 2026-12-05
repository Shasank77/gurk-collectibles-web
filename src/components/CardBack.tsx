/**
 * Placeholder for a card with no photo yet: an original Gurk Collectibles card back (not the official
 * Pokémon card back, which is trademarked artwork). Pure CSS + inline SVG, no image request.
 */
export function CardBack({ sku, large = false }: { sku: string; large?: boolean }) {
  return (
    <div className="w-full aspect-[3/4] card-stage rounded-lg flex items-center justify-center p-[6%]" role="img" aria-label={`Photo coming soon (${sku})`}>
      <div
        className="relative h-full aspect-[63/88] max-w-full rounded-[6%/4.3%] p-[5%] shadow-lg"
        style={{ background: "linear-gradient(145deg, #2a1b5e 0%, #1a1040 45%, #0d0a24 100%)" }}
      >
        <div
          className="relative h-full w-full rounded-[4%/2.9%] border-2 border-[#a78bfa]/60 overflow-hidden flex flex-col items-center justify-center gap-[6%]"
          style={{
            backgroundImage:
              "repeating-linear-gradient(45deg, rgba(167,139,250,0.10) 0 2px, transparent 2px 14px), repeating-linear-gradient(-45deg, rgba(34,211,238,0.08) 0 2px, transparent 2px 14px)",
          }}
        >
          <svg viewBox="0 0 100 100" className="w-[58%] h-auto drop-shadow-[0_0_12px_rgba(167,139,250,0.45)]" aria-hidden>
            <polygon points="50,4 92,27 92,73 50,96 8,73 8,27" fill="#120c30" stroke="#a78bfa" strokeWidth="3" />
            <polygon points="50,16 81,33 81,67 50,84 19,67 19,33" fill="none" stroke="#22d3ee" strokeOpacity="0.55" strokeWidth="1.5" />
            <text x="50" y="63" textAnchor="middle" fontSize="40" fontWeight="800" fontFamily="system-ui, sans-serif" fill="#ffffff">
              G
            </text>
          </svg>
          <p className={`text-center font-semibold tracking-[0.2em] uppercase text-white/85 leading-tight ${large ? "text-sm" : "text-[9px] sm:text-[10px]"}`}>
            Gurk
            <br />
            Collectibles
          </p>
          <p className={`absolute bottom-[5%] inset-x-0 text-center text-white/70 ${large ? "text-sm" : "text-[9px] sm:text-[10px]"}`}>
            Photo coming soon
          </p>
        </div>
      </div>
    </div>
  );
}
