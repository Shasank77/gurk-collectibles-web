import type { Metadata } from "next";
import Link from "next/link";
import { ProductGrid } from "@/components/ProductCard";
import { getProducts, type Product } from "@/lib/catalogue";

export const metadata: Metadata = {
  title: "EB Games stamped Pokémon promo cards",
  description:
    "EB Games exclusive and stamped Pokémon promo cards, in stock in Australia. Shipped from Grafton NSW, prices include GST.",
  alternates: { canonical: "/promos/eb-games" },
};

export const dynamic = "force-dynamic";

/** Australian EB Games retail promos: the Sheet names them "(EB Games Exclusive)", "(EB Games Promo)" and so on. */
const isEbGamesPromo = (p: Product) => /\bEB ?Games?\b/i.test(p.name);

export default async function EbGamesPromos() {
  const items = (await getProducts()).filter(isEbGamesPromo);
  return (
    <div className="space-y-6">
      <p className="text-sm text-muted">
        <Link prefetch={false} href="/shop" className="hover:text-brand">Shop</Link> › EB Games promos
      </p>
      <div className="space-y-2">
        <h1 className="text-3xl font-bold">EB Games stamped Pokémon promos</h1>
        <p className="text-muted max-w-3xl leading-relaxed">
          EB Games exclusive Pokémon promos were only released through EB Games stores, so they can be hard to find later. These are the
          ones we have in stock right now, each with its own listing showing the condition.
          Prices are in AUD and include GST, and everything ships from Grafton, NSW.
        </p>
      </div>
      <ProductGrid products={items} />
    </div>
  );
}
