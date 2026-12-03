import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ProductImage } from "@/components/ProductCard";
import { categories, categoryOf, getProductBySlug, getProducts, slugOf } from "@/lib/catalogue";
import { formatAUD, gstIncluded } from "@/lib/money";
import { requiredTier } from "@/lib/shipping";
import { site } from "@/lib/site";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return getProducts().map((p) => ({ slug: slugOf(p) }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = getProductBySlug((await params).slug);
  return p ? { title: `${p.name} ${p.number ?? ""}`.trim(), description: `${p.name}, ${p.set}. ${p.condition}. Ships from Grafton NSW.` } : {};
}

export default async function ProductPage({ params }: Props) {
  const p = getProductBySlug((await params).slug);
  if (!p) notFound();
  const cat = categories.find((c) => c.slug === categoryOf(p))!;
  const tier = requiredTier(p.price);
  const details: [string, string | undefined][] = [
    ["Set", p.set], ["Number", p.number], ["Rarity", p.rarity], ["Language", p.language], ["Condition", p.condition], ["SKU", p.sku],
  ];
  return (
    <div className="space-y-6">
      <p className="text-sm text-muted">
        <Link href="/shop" className="hover:text-brand">Shop</Link> / <Link href={`/shop/${cat.slug}`} className="hover:text-brand">{cat.name}</Link>
      </p>
      <div className="grid md:grid-cols-2 gap-8">
        <div className="max-w-sm w-full mx-auto"><ProductImage product={p} large /></div>
        <div className="space-y-5">
          <h1 className="text-3xl font-bold">{p.name}</h1>
          <div>
            <p className="text-3xl font-semibold">{formatAUD(p.price)}</p>
            <p className="text-sm text-muted">Includes GST of {formatAUD(gstIncluded(p.price))}. Postage calculated at checkout.</p>
          </div>
          <button disabled className="w-full sm:w-auto rounded-full bg-brand text-brand-ink px-6 py-3 font-medium opacity-60 cursor-not-allowed">
            Checkout opens soon
          </button>
          {!site.live && (
            <p className="text-sm">
              Want it now? <a href={site.ebayUrl} className="text-brand underline">Find it in our eBay store</a>.
            </p>
          )}
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
            {details.filter(([, v]) => v).map(([k, v]) => (
              <div key={k} className="contents"><dt className="text-muted">{k}</dt><dd>{v}</dd></div>
            ))}
          </dl>
          <div className="rounded-xl border border-border bg-surface p-4 text-sm space-y-1">
            <p>The item in the photos is the exact one you&apos;ll receive.</p>
            <p>Sent as: <strong>{tier.label}</strong> ({tier.description}).</p>
            <p>Dispatched from {site.location} within 2 business days. <Link href="/shipping-returns" className="underline">Shipping and returns</Link></p>
          </div>
        </div>
      </div>
    </div>
  );
}
