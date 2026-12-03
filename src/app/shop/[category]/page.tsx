import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ProductGrid } from "@/components/ProductCard";
import { categories, getProductsIn, type CategorySlug } from "@/lib/catalogue";

type Props = { params: Promise<{ category: string }> };

export function generateStaticParams() {
  return categories.map((c) => ({ category: c.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category } = await params;
  const c = categories.find((x) => x.slug === category);
  return { title: c ? `${c.name} Pokémon` : "Shop" };
}

export default async function CategoryPage({ params }: Props) {
  const { category } = await params;
  const c = categories.find((x) => x.slug === category);
  if (!c) notFound();
  return (
    <div className="space-y-6">
      <p className="text-sm text-muted"><Link href="/shop" className="hover:text-brand">Shop</Link> / {c.name}</p>
      <div>
        <h1 className="text-3xl font-bold">{c.name}</h1>
        <p className="text-muted mt-1">{c.blurb}</p>
      </div>
      <ProductGrid products={getProductsIn(c.slug as CategorySlug)} />
    </div>
  );
}
