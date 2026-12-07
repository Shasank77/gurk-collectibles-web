import { categoryOf, sellsOnSite, type Product } from "@/lib/catalogue";

export type GiftSection = { id: string; title: string; blurb: string; items: Product[]; more: string };

const PER_SECTION = 8;
const buyable = (p: Product) => p.price !== null && p.price > 0 && sellsOnSite(p);
/** Photos first (they sell better), then the dearest within the band. */
const pick = (list: Product[]) =>
  [...list].sort((a, b) => Number(b.images.length > 0) - Number(a.images.length > 0) || (b.price ?? 0) - (a.price ?? 0)).slice(0, PER_SECTION);

/** Christmas gift guide sections from the live catalogue. Empty sections are left out. */
export function giftSections(products: Product[]): GiftSection[] {
  const ok = products.filter(buyable);
  const pokemon = ok.filter((p) => categoryOf(p) !== "coins");
  const price = (p: Product) => p.price!;
  const sections: GiftSection[] = [
    {
      id: "stocking-fillers",
      title: "Stocking fillers under $20",
      blurb: "Single cards and packs that fit in a stocking.",
      items: pick(pokemon.filter((p) => price(p) < 20)),
      more: "/shop?max=20",
    },
    {
      id: "under-50",
      title: "Gifts under $50",
      blurb: "Illustration rares and small sealed product for the collector who opens everything.",
      items: pick(pokemon.filter((p) => price(p) >= 20 && price(p) < 50)),
      more: "/shop?min=20&max=50",
    },
    {
      id: "sealed",
      title: "Something to open on Christmas morning",
      blurb: "Elite Trainer Boxes, collections and booster bundles, factory sealed.",
      items: pick(ok.filter((p) => categoryOf(p) === "sealed" && price(p) < 300)),
      more: "/shop/sealed",
    },
    {
      id: "graded",
      title: "For the serious collector",
      blurb: "Graded slabs and big sealed boxes, sent tracked, signed for and insured.",
      items: pick(ok.filter((p) => categoryOf(p) === "graded" || (categoryOf(p) === "sealed" && price(p) >= 300))),
      more: "/shop/graded",
    },
  ];
  return sections.filter((s) => s.items.length > 0);
}
