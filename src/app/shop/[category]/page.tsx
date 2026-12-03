import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ProductGrid } from "@/components/ProductCard";
import { categories, getProductsIn, type CategorySlug } from "@/lib/catalogue";

type Props = { params: Promise<{ category: string }> };

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category } = await params;
  const c = categories.find((x) => x.slug === category);
  if (!c) return { title: "Shop" };
  const title = c.slug === "coins" ? "Australian coins" : `${c.name} Pokémon cards`;
  return { title, description: `${c.blurb} Shipped from Grafton NSW, prices include GST.`, alternates: { canonical: `/shop/${c.slug}` } };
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
      <ProductGrid products={await getProductsIn(c.slug as CategorySlug)} />
    </div>
  );
}
