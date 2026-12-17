import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductGrid } from "@/components/ProductCard";
import { getProducts } from "@/lib/catalogue";
import { pokemonBySlug, productsFor } from "@/lib/pokemon";

type Props = { params: Promise<{ name: string }> };

export const dynamic = "force-dynamic";

async function load(slug: string) {
  const name = pokemonBySlug(slug);
  return { name, items: name ? productsFor(await getProducts(), name) : [] };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = (await params).name;
  const { name, items } = await load(slug);
  if (!name || !items.length) return { title: "Not found", robots: { index: false } };
  return {
    title: `${name} Pokémon cards for sale in Australia`,
    description: `${items.length} ${name} ${items.length === 1 ? "item" : "cards and products"} in stock at Gurk Collectibles. Prices in AUD incl. GST, shipped from Grafton NSW.`,
    alternates: { canonical: `/pokemon/${slug}` },
    // A page with one item is thin; keep it out of Google until there's more.
    ...(items.length < 2 && { robots: { index: false, follow: true } }),
  };
}

export default async function PokemonPage({ params }: Props) {
  const slug = (await params).name;
  const { name, items } = await load(slug);
  if (!name || !items.length) notFound();
  const singles = items.filter((p) => !/sealed|box|bundle|collection|tin|pack|etb/i.test(`${p.type} ${p.name}`)).length;
  return (
    <div className="space-y-6">
      <p className="text-sm text-muted">
        <Link prefetch={false} href="/pokemon" className="hover:text-brand">All Pokémon</Link> › {name}
      </p>
      <div>
        <h1 className="text-3xl font-bold">{name} cards</h1>
        <p className="text-muted mt-1">
          {items.length} {name} {items.length === 1 ? "item" : "items"} in stock
          {singles && singles < items.length ? `, ${singles} cards and ${items.length - singles} sealed` : ""}, dearest first. Prices in AUD and include GST.
        </p>
      </div>
      <ProductGrid products={items} />
    </div>
  );
}
