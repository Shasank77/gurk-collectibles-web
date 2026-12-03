import Link from "next/link";
import type { Metadata } from "next";
import { ProductGrid } from "@/components/ProductCard";
import { categories, getProducts } from "@/lib/catalogue";

export const metadata: Metadata = {
  title: "Shop Pokémon cards and sealed product",
  description: "Pokémon singles, graded slabs, sealed booster boxes and Elite Trainer Boxes. Australian seller, prices include GST.",
  alternates: { canonical: "/shop" },
};

export const dynamic = "force-dynamic";

export default async function Shop() {
  const products = await getProducts();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Shop Pokémon cards and sealed product</h1>
        <p className="text-muted mt-1">{products.length} items in stock, shipped Australia-wide from Grafton NSW.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {categories.map((c) => (
          <Link key={c.slug} href={`/shop/${c.slug}`} className="rounded-full border border-border px-4 py-1.5 text-sm hover:border-brand">{c.name}</Link>
        ))}
      </div>
      <ProductGrid products={products} />
    </div>
  );
}
