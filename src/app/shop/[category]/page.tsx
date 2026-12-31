import { Breadcrumbs } from "@/components/Breadcrumbs";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ShopBrowser } from "@/components/ShopBrowser";
import { listingShare } from "@/lib/shareImage";
import { parseBrowse } from "@/lib/browse";
import { categories, categoryIntros, getProductsIn, type CategorySlug } from "@/lib/catalogue";
import { freeShippingOver } from "@/lib/checkout";
import { ldJson, productItemList } from "@/lib/structuredData";

type Props = {
  params: Promise<{ category: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category } = await params;
  const c = categories.find((x) => x.slug === category);
  if (!c) return { title: "Shop" };
  const title = c.slug === "coins" ? "Australian coins" : `${c.name} Pokémon cards`;
  const description = `${c.blurb} Shipped from Grafton NSW, prices include GST.`;
  return {
    title,
    description,
    alternates: { canonical: `/shop/${c.slug}` },
    ...listingShare(await getProductsIn(c.slug as CategorySlug), title, description, `/shop/${c.slug}`),
  };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const sp = (await searchParams) ?? {};
  const { category } = await params;
  const c = categories.find((x) => x.slug === category);
  if (!c) notFound();
  const products = await getProductsIn(c.slug as CategorySlug);
  return (
    <div className="space-y-6">
      <Breadcrumbs trail={[{ label: "Shop", href: "/shop" }, { label: c.name }]} pageUrl={`/shop/${c.slug}`} />
      <div>
        <h1 className="text-3xl font-bold">{c.name}</h1>
        <p className="text-muted mt-1">{c.blurb}</p>
      </div>
      <ShopBrowser base={`/shop/${c.slug}`} products={products} browse={parseBrowse(sp)} />
      {/* Below the products, so on a phone the cards come first. */}
      {categoryIntros[c.slug] && (
        <p className="text-sm text-muted max-w-3xl leading-relaxed">{categoryIntros[c.slug]!.replace("{free}", String(freeShippingOver()))}</p>
      )}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(productItemList(c.name, products)) }} />
    </div>
  );
}
