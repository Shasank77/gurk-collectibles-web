import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ProductImage } from "@/components/ProductCard";
import { AddToCart } from "@/components/cart";
import { Gallery } from "@/components/Gallery";
import { categories, categoryOf, ebayLinkOf, getProductBySlug, productUrl, sellsOnSite, slugOf } from "@/lib/catalogue";
import { afterpayInstalment, freeShippingOver } from "@/lib/checkout";
import { formatAUD, gstIncluded } from "@/lib/money";
import { requiredTier } from "@/lib/shipping";
import { site } from "@/lib/site";

type Props = { params: Promise<{ slug: string }> };

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getProductBySlug((await params).slug);
  if (!p) return { title: "Not found" };
  const title = [p.name, p.number, p.set].filter(Boolean).join(" ");
  const description = `${p.name}${p.set ? `, ${p.set}` : ""}${p.number ? ` ${p.number}` : ""}. ${p.condition}. ${
    p.price === null ? "" : `${formatAUD(p.price)} incl. GST. `
  }Ships from Grafton NSW within 2 business days.`;
  return {
    title,
    description,
    alternates: { canonical: `/product/${slugOf(p)}` },
    openGraph: { title, description, url: productUrl(p), images: p.images.length ? p.images.slice(0, 1) : ["/og.jpg"] },
    twitter: { card: "summary_large_image", title, description, images: p.images.length ? p.images.slice(0, 1) : ["/og.jpg"] },
    // Price tags that Facebook, Messenger and Pinterest show on shared product links.
    ...(p.price !== null && {
      other: { "product:price:amount": p.price.toFixed(2), "product:price:currency": "AUD", "og:availability": "instock" },
    }),
  };
}

export default async function ProductPage({ params }: Props) {
  const p = await getProductBySlug((await params).slug);
  if (!p) notFound();
  const cat = categories.find((c) => c.slug === categoryOf(p))!;
  const tier = p.price === null ? null : requiredTier(p.price);
  const details: [string, string | undefined][] = [
    ["Set", p.set], ["Number", p.number], ["Rarity", p.rarity], ["Language", p.language], ["Condition", p.condition], ["SKU", p.sku],
  ];
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: [p.name, p.number].filter(Boolean).join(" "),
    sku: p.sku,
    category: cat.name,
    image: p.images,
    description: p.description || [p.set, p.rarity, p.condition, categoryOf(p) === "coins" ? null : p.language].filter(Boolean).join(", "),
    brand: categoryOf(p) === "coins" ? undefined : { "@type": "Brand", name: "Pokémon" },
    ...(p.price !== null && {
      offers: {
        "@type": "Offer",
        url: productUrl(p),
        priceCurrency: "AUD",
        price: p.price.toFixed(2),
        availability: "https://schema.org/InStock",
        itemCondition: /sealed/i.test(p.condition) ? "https://schema.org/NewCondition" : "https://schema.org/UsedCondition",
        seller: { "@type": "Organization", name: site.name },
      },
    }),
  };

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted">
        <Link href="/shop" className="hover:text-brand">Shop</Link> / <Link href={`/shop/${cat.slug}`} className="hover:text-brand">{cat.name}</Link>
      </p>
      <div className="grid md:grid-cols-2 gap-8">
        <div className="max-w-sm w-full mx-auto space-y-3">
          {p.images.length && !p.stockImage ? <Gallery images={p.images} alt={p.name} /> : <ProductImage product={p} large />}
        </div>
        <div className="space-y-5">
          <h1 className="text-3xl font-bold">
            {p.name}
            {p.number && <span className="text-muted font-normal"> {p.number}</span>}
          </h1>
          <div>
            {p.price === null ? (
              <p className="text-2xl font-semibold">Make an offer</p>
            ) : (
              <>
                <p className="text-3xl font-semibold">{formatAUD(p.price)}</p>
                <p className="text-sm text-muted">
                  Includes GST of {formatAUD(gstIncluded(p.price))}.{" "}
                  {sellsOnSite(p)
                    ? `Postage calculated at checkout, free on orders over $${freeShippingOver()}.`
                    : "Coins are sold through our eBay store."}
                </p>
                {site.checkoutOpen && site.afterpay && sellsOnSite(p) && afterpayInstalment(p.price) !== null && (
                  <p className="text-sm">
                    Or 4 interest-free payments of <strong>{formatAUD(afterpayInstalment(p.price)!)}</strong> with Afterpay.
                  </p>
                )}
              </>
            )}
          </div>
          <div className="flex flex-wrap gap-3">
            {site.checkoutOpen && p.price !== null && sellsOnSite(p) ? (
              <AddToCart sku={p.sku} />
            ) : (
              <a href={ebayLinkOf(p)} className="rounded-full bg-brand text-brand-ink px-6 py-3 font-medium" rel="nofollow">
                Buy on eBay
              </a>
            )}
            <Link href="/contact" className="rounded-full border border-border px-6 py-3 font-medium hover:border-brand">
              Ask a question
            </Link>
          </div>
          <ul className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            {[
              ["★ " + site.ebayFeedback, `${site.ebayOrders} eBay orders`, site.ebayUrl],
              ["Ships in 2 business days", `From ${site.location}, Australia Post`, "/shipping-returns"],
              site.checkoutOpen
                ? ["Secure checkout", "Stripe: card, Apple Pay, Google Pay", "/shipping-returns"]
                : ["eBay buyer protection", "Buy through our eBay store", site.ebayUrl],
            ].map(([t, s, href]) => (
              <li key={t}>
                <a href={href} className="block rounded-xl glass px-3 py-2 hover:border-brand">
                  <span className="block font-semibold">{t}</span>
                  <span className="block text-muted">{s}</span>
                </a>
              </li>
            ))}
          </ul>
          {!site.checkoutOpen && (
            <p className="text-sm text-muted">Checkout on this site opens soon. Until then, buy through our eBay store for full buyer protection.</p>
          )}
          {p.description && <p className="whitespace-pre-line leading-relaxed">{p.description}</p>}
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
            {details.filter(([, v]) => v).map(([k, v]) => (
              <div key={k} className="contents"><dt className="text-muted">{k}</dt><dd>{v}</dd></div>
            ))}
          </dl>
          <div className="rounded-2xl glass p-4 text-sm space-y-1">
            {p.stockImage ? (
              <p>
                The picture is the official card image, not a photo of this copy. You&apos;ll get this card in the condition listed.{" "}
                <Link href="/contact" className="underline">Ask for real photos</Link> before you buy.
              </p>
            ) : (
              <p>The item in the photos is the exact one you&apos;ll receive.</p>
            )}
            {tier && <p>Sent as: <strong>{tier.label}</strong> ({tier.description}).</p>}
            <p>Dispatched from {site.location} within 2 business days. <Link href="/shipping-returns" className="underline">Shipping and returns</Link></p>
          </div>
        </div>
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    </div>
  );
}
