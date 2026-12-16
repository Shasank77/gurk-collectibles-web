import { NextResponse } from "next/server";
import { filterProducts, parseBrowse } from "@/lib/browse";
import { getProducts, slugOf } from "@/lib/catalogue";
import { sized } from "@/lib/images";
import { formatAUD } from "@/lib/money";

export const dynamic = "force-dynamic";

/** GET /api/search?q=char -> up to 6 matches for the as-you-type list, plus how many match in total. Public fields only. */
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 80);
  if (q.length < 2) return NextResponse.json({ q, total: 0, items: [] });
  try {
    const found = filterProducts(await getProducts(), parseBrowse({ q }));
    const items = found.slice(0, 6).map((p) => ({
      slug: slugOf(p),
      name: p.name,
      detail: [p.set, p.number, p.language === "Japanese" ? "JP" : null].filter(Boolean).join(" · "),
      price: p.price === null ? "Make an offer" : formatAUD(p.price),
      image: p.images[0] ? sized(p.images[0], 200) : null,
    }));
    return NextResponse.json({ q, total: found.length, items }, { headers: { "cache-control": "public, max-age=60" } });
  } catch {
    return NextResponse.json({ q, total: 0, items: [], error: "Search is busy, press Search instead." }, { status: 502 });
  }
}
