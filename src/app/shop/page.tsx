import Link from "next/link";
import type { Metadata } from "next";
import { ShopBrowser } from "@/components/ShopBrowser";
import { parseBrowse } from "@/lib/browse";
import { categories, categoryOf, getProducts, getSales } from "@/lib/catalogue";
import { SaleBanner } from "@/components/SaleBadge";
import { FeaturedDeal } from "@/components/FeaturedDeal";
import { featuredDeal } from "@/lib/featured";

export const metadata: Metadata = {
  title: "Shop Pokémon cards and sealed product",
  description: "Pokémon singles, graded slabs, sealed booster boxes and Elite Trainer Boxes. Australian seller, prices include GST.",
  alternates: { canonical: "/shop" },
};

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Shop({ searchParams }: Props) {
  const [products, sales, sp] = await Promise.all([getProducts(), getSales(), searchParams]);
  const deal = featuredDeal(products);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Shop Pokémon cards and sealed product</h1>
        <p className="text-muted mt-1">
          {products.length} items in stock, shipped Australia-wide from Grafton NSW.{" "}
          <Link prefetch={false} href="/sets" className="text-brand underline underline-offset-2">Shop by set →</Link>
          {" · "}
          <Link prefetch={false} href="/pokemon" className="text-brand underline underline-offset-2">Shop by Pokémon →</Link>
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {categories.map((c) => {
          const n = products.filter((p) => categoryOf(p) === c.slug).length;
          return n ? (
            <Link prefetch={false} key={c.slug} href={`/shop/${c.slug}`} className="rounded-full border border-border px-4 py-1.5 text-sm hover:border-brand">
              {c.name} <span className="text-muted tabular-nums">({n})</span>
            </Link>
          ) : null;
        })}
      </div>
      <SaleBanner sales={sales} />
      {deal && <FeaturedDeal deal={deal} compact />}
      <ShopBrowser base="/shop" products={products} browse={parseBrowse(sp)} />
    </div>
  );
}
