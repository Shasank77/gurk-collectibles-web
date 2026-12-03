import Link from "next/link";
import type { Metadata } from "next";
import { ProductGrid } from "@/components/ProductCard";
import { categories, getProducts } from "@/lib/catalogue";

export const metadata: Metadata = { title: "Shop" };

export default function Shop() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Shop</h1>
      <div className="flex flex-wrap gap-2">
        {categories.map((c) => (
          <Link key={c.slug} href={`/shop/${c.slug}`} className="rounded-full border border-border px-4 py-1.5 text-sm hover:border-brand">{c.name}</Link>
        ))}
      </div>
      <ProductGrid products={getProducts()} />
    </div>
  );
}
