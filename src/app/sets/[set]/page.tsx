import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductGrid } from "@/components/ProductCard";
import { listingShare } from "@/lib/shareImage";
import { getProducts } from "@/lib/catalogue";
import { productsInSet } from "@/lib/sets";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { ldJson, productItemList } from "@/lib/structuredData";

type Props = { params: Promise<{ set: string }> };

export const dynamic = "force-dynamic";

async function load(slug: string) {
  const items = productsInSet(await getProducts(), slug).sort((a, b) => (b.price ?? 0) - (a.price ?? 0));
  return { items, name: items[0]?.set ?? "" };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = (await params).set;
  const { items, name } = await load(slug);
  if (!items.length) return { title: "Set not found", robots: { index: false } };
  const jp = items.every((p) => p.language === "Japanese");
  const title = `${name} Pokémon cards${jp ? " (Japanese)" : ""}`;
  const description = `${items.length} ${name} ${items.length === 1 ? "item" : "cards and products"} in stock at Gurk Collectibles, Australia. Prices in AUD incl. GST, shipped from Grafton NSW.`;
  return {
    title,
    description,
    alternates: { canonical: `/sets/${slug}` },
    ...listingShare(items, title, description, `/sets/${slug}`),
  };
}

export default async function SetPage({ params }: Props) {
  const slug = (await params).set;
  const { items, name } = await load(slug);
  if (!items.length) notFound();
  const jp = items.every((p) => p.language === "Japanese");
  return (
    <div className="space-y-6">
      <Breadcrumbs trail={[{ label: "All sets", href: "/sets" }, { label: name }]} pageUrl={`/sets/${slug}`} />
      <div>
        <h1 className="text-3xl font-bold">{name}</h1>
        <p className="text-muted mt-1">
          {items.length} {items.length === 1 ? "item" : "items"} from {name}
          {jp ? ", Japanese," : ""} in stock now. Prices in AUD and include GST.
        </p>
      </div>
      <ProductGrid products={items} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(productItemList(`${name} Pokémon cards`, items)) }} />
    </div>
  );
}
