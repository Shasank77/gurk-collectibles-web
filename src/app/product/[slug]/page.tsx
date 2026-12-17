import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { PayMarks } from "@/components/PayMarks";
import { SaveHeart } from "@/components/Saved";
import type { Metadata } from "next";
import { SaleLine } from "@/components/SaleBadge";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { ShareWish } from "@/components/ShareWish";
import { RecentlyViewed } from "@/components/RecentlyViewed";
import { ProductImage } from "@/components/ProductCard";
import { AddToCart } from "@/components/cart";
import { StickyBuy } from "@/components/PhoneBar";
import { Gallery } from "@/components/Gallery";
import { relatedProducts } from "@/lib/related";
import { ProductGrid } from "@/components/ProductCard";
import { SoldItem } from "@/components/SoldItem";
import { unitsOf, altOf, categories, categoryOf, ebayLinkOf, getBySkuInSlug, getProductBySlug, getProducts, getSoldBySlug, photoLabels, productUrl, sellsOnSite, slugOf, type Product } from "@/lib/catalogue";
import { afterpayInstalment, freeShippingOver, shippingPrices } from "@/lib/checkout";
import { postageLine } from "@/lib/postage";
import { pricePerPack } from "@/lib/packs";
import { formatAUD, gstIncluded } from "@/lib/money";
import { requiredTier } from "@/lib/shipping";
import { christmasLine, deliveryEstimate } from "@/lib/delivery";
import { productMeta } from "@/lib/seo";
import { site } from "@/lib/site";
import { sized } from "@/lib/images";
import { setSlug } from "@/lib/sets";
import { conditionAnchor } from "@/lib/conditions";
import { jsonLd as toJsonLd } from "@/lib/jsonLd";

type Props = { params: Promise<{ slug: string }> };

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = (await params).slug;
  const p = await getProductBySlug(slug);
  if (!p) {
    const sold = await getSoldBySlug(slug);
    return sold ? { title: `Sold: ${[sold.name, sold.number].filter(Boolean).join(" ")}`, robots: { index: false, follow: true } } : { title: "Not found" };
  }
  const { title, description } = productMeta(p, freeShippingOver());
  return {
    title,
    description,
    alternates: { canonical: `/product/${slugOf(p)}` },
    // Primary (front) photo is the share image; the brand card when there's no photo yet.
    openGraph: {
      title,
      description,
      url: productUrl(p),
      type: "website",
      images: p.images.length ? [{ url: sized(p.images[0], 1200, true), alt: altOf(p, "front") }] : [{ url: "/og.jpg", width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image", title, description, images: p.images.length ? [sized(p.images[0], 1200, true)] : ["/og.jpg"] },
    // Price tags that Facebook, Messenger and Pinterest show on shared product links.
    ...(p.price !== null && {
      other: { "product:price:amount": p.price.toFixed(2), "product:price:currency": "AUD", "og:availability": "instock" },
    }),
  };
}

/** The set under the heading, unless the name already says it (sealed product usually does) or it's a coin. */
function showSetUnder(p: { name: string; set?: string }, category: string): boolean {
  return !!p.set && category !== "coins" && !p.name.toLowerCase().includes(p.set.toLowerCase());
}

/** Leaves out detail rows the Sheet fills with a placeholder such as "None" or "N/A". */
const hasValue = (v: string | undefined) => !!v && !/^(none|n\/?a|-|—|unknown)$/i.test(v.trim());

export default async function ProductPage({ params }: Props) {
  const slug = (await params).slug;
  const p = await getProductBySlug(slug);
  if (!p) {
    const sold = await getSoldBySlug(slug);
    if (!sold) {
      // The name was corrected in the Sheet since this link was made: same item, new address.
      const moved = await getBySkuInSlug(slug);
      if (moved && slugOf(moved) !== slug) permanentRedirect(`/product/${slugOf(moved)}`);
      notFound();
    }
    return <SoldItem p={sold} similar={relatedProducts(sold, await getProducts(), 8)} />;
  }
  const related = relatedProducts(p, await getProducts());
  const cat = categories.find((c) => c.slug === categoryOf(p))!;
  const tier = p.price === null ? null : requiredTier(p.price);
  const delivery = deliveryEstimate(new Date());
  const perPack = pricePerPack(p);
  const details: [string, string | undefined][] = [
    ["Set", p.set], ["Number", p.number], ["Rarity", p.rarity], ["Language", p.language], ["Condition", p.condition], ["SKU", p.sku],
  ];
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${productUrl(p)}#product`,
    url: productUrl(p),
    name: [p.name, p.number].filter(Boolean).join(" "),
    sku: p.sku,
    mpn: p.number || undefined,
    category: cat.name,
    image: p.images.length ? p.images.map((u) => sized(u, 1200, true)) : undefined,
    description: p.description || [p.set, p.rarity, p.condition, categoryOf(p) === "coins" ? null : p.language].filter(Boolean).join(", "),
    brand: categoryOf(p) === "coins" ? undefined : { "@type": "Brand", name: "Pokémon" },
    ...(p.price !== null && {
      offers: {
        "@type": "Offer",
        url: productUrl(p),
        priceCurrency: "AUD",
        price: p.price.toFixed(2),
        // A sale price is only valid until the sale ends.
        ...(p.sale?.ends && { priceValidUntil: p.sale.ends }),
        // GST-inclusive, as shown on the page.
        valueAddedTaxIncluded: true,
        availability: "https://schema.org/InStock",
        itemCondition: categoryOf(p) === "sealed" ? "https://schema.org/NewCondition" : "https://schema.org/UsedCondition",
        shippingDetails: {
          "@type": "OfferShippingDetails",
          shippingDestination: { "@type": "DefinedRegion", addressCountry: "AU" },
          shippingRate: {
            "@type": "MonetaryAmount",
            currency: "AUD",
            value: freeShippingOver() > 0 && p.price >= freeShippingOver() ? 0 : shippingPrices()[requiredTier(p.price).id],
          },
          // Dispatched within 2 business days from Grafton, then Australia Post 2 to 10 business days (/shipping).
          deliveryTime: {
            "@type": "ShippingDeliveryTime",
            handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 2, unitCode: "DAY" },
            transitTime: { "@type": "QuantitativeValue", minValue: 2, maxValue: 10, unitCode: "DAY" },
          },
        },
        // Matches /returns: no change-of-mind returns (faulty or incorrect items are covered by the ACL).
        hasMerchantReturnPolicy: {
          "@type": "MerchantReturnPolicy",
          applicableCountry: "AU",
          returnPolicyCategory: "https://schema.org/MerchantReturnNotPermitted",
          merchantReturnLink: `${site.url}/returns`,
        },
        seller: { "@type": "Organization", name: site.name },
      },
    }),
  };

  // Shop › Singles › Ascended Heroes › Pikachu ex: the set level tells buyers and Google which printing this is.
  const trail = [
    { label: "Shop", href: "/shop" },
    { label: cat.name, href: `/shop/${cat.slug}` },
    ...(p.set && cat.slug !== "coins" && cat.slug !== "lots" ? [{ label: p.set, href: `/sets/${setSlug(p.set)}` }] : []),
  ];
  const breadcrumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      ...trail.map((t, i) => ({ "@type": "ListItem", position: i + 1, name: t.label, item: `${site.url}${t.href}` })),
      { "@type": "ListItem", position: trail.length + 1, name: p.name, item: productUrl(p) },
    ],
  };

  return (
    <div className="space-y-6">
      <Breadcrumbs trail={[...trail, { label: p.name }]} />
      <div className="grid md:grid-cols-2 gap-8">
        <div className="max-w-sm w-full mx-auto space-y-3">
          {p.images.length && !p.stockImage ? (
            <Gallery images={p.images} labels={photoLabels(p)} alt={altOf(p)} />
          ) : (
            <ProductImage product={p} large eager />
          )}
        </div>
        <div className="space-y-5">
          <h1 className="text-3xl font-bold">
            {p.name}
            {p.number && <span className="text-muted font-normal"> {p.number}</span>}
            {showSetUnder(p, cat.slug) && <span className="block mt-1 text-base font-normal text-muted">{p.set}</span>}
          </h1>
          <div>
            {p.price === null ? (
              <p className="text-2xl font-semibold">Make an offer</p>
            ) : (
              <>
                <p className="text-3xl font-semibold">
                  {formatAUD(p.price)}
                  {p.wasPrice !== undefined && <s className="ml-3 text-lg font-normal text-muted">{formatAUD(p.wasPrice)}</s>}
                </p>
                {p.sale && <SaleLine sale={p.sale} />}
                {unitsOf(p).length > 1 && <p className="text-sm font-medium text-accent">{unitsOf(p).length} available</p>}
                {unitsOf(p).length === 1 && cat.slug === "sealed" && <p className="text-sm font-medium text-accent">Last one in stock</p>}
                {perPack && (
                  <p className="text-sm">
                    About <strong>{formatAUD(perPack.each)}</strong> a pack ({perPack.packs} packs).
                  </p>
                )}
                <p className="text-sm text-muted">
                  Includes GST of {formatAUD(gstIncluded(p.price))}.{" "}
                  {sellsOnSite(p) ? postageLine(p.price) : "Coins are sold through our eBay store."}
                </p>
                {site.checkoutOpen && site.afterpay && sellsOnSite(p) && afterpayInstalment(p.price) !== null && (
                  <p className="text-sm">
                    Or 4 interest-free payments of <strong>{formatAUD(afterpayInstalment(p.price)!)}</strong> with Afterpay.
                  </p>
                )}
              </>
            )}
          </div>
          <div id="buy-buttons" className="flex flex-wrap gap-3">
            {site.checkoutOpen && p.price !== null && sellsOnSite(p) ? (
              <AddToCart units={unitsOf(p)} name={p.name} />
            ) : (
              <a href={ebayLinkOf(p)} className="rounded-full bg-brand text-brand-ink px-6 py-3 font-medium" rel="nofollow">
                Buy on eBay
              </a>
            )}
            <SaveHeart
              item={{ slug: slugOf(p), name: [p.name, p.number].filter(Boolean).join(" "), price: p.price === null ? null : formatAUD(p.price), image: p.images[0] && sized(p.images[0], 200) }}
            />
            <ShareWish url={productUrl(p)} title={[p.name, p.number].filter(Boolean).join(" ")} price={p.price === null ? null : formatAUD(p.price)} />
          </div>
          {site.checkoutOpen && sellsOnSite(p) && p.price !== null && <PayMarks />}
          <AskAbout p={p} />
          {sellsOnSite(p) && p.price !== null && (
            <div className="rounded-xl border border-border px-4 py-3 text-sm">
              <p>
                Order today, arrives around <strong>{delivery.arrives}</strong> with Australia Post.
              </p>
              {delivery.christmasDaysLeft !== null && <p className="text-brand font-medium">🎄 {christmasLine(delivery.christmasDaysLeft)}</p>}
            </div>
          )}
          <ul className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            {[
              ["★ " + site.ebayFeedback, `${site.ebayOrders} eBay orders`, site.ebayUrl],
              ["Ships in 2 business days", `From ${site.location}, Australia Post`, "/shipping"],
              site.checkoutOpen
                ? ["Secure checkout", "Stripe: card, Apple Pay, Google Pay", "/shipping"]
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
            {details.filter(([, v]) => hasValue(v)).map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-muted">{k}</dt>
                <dd>
                  {k === "Set" && cat.slug !== "coins" && cat.slug !== "lots" ? (
                    <Link prefetch={false} href={`/sets/${setSlug(v!)}`} className="underline underline-offset-2 hover:text-brand">{v}</Link>
                  ) : k === "Condition" && conditionAnchor(v!) ? (
                    <>
                      {v}{" "}
                      <Link prefetch={false} href={`/guides/pokemon-card-conditions-explained#${conditionAnchor(v!)}`} className="text-xs text-muted underline underline-offset-2 hover:text-brand">
                        What does this mean?
                      </Link>
                    </>
                  ) : (
                    v
                  )}
                </dd>
              </div>
            ))}
          </dl>
          <div className="rounded-2xl glass p-4 text-sm space-y-1">
            {p.stockImage ? (
              <p>
                {cat.slug === "sealed"
                  ? "The picture is the official product image, not a photo of this box. You'll get it factory sealed."
                  : "The picture is the official card image, not a photo of this copy. You'll get this card in the condition listed."}{" "}
                <Link prefetch={false} href="/contact" className="underline">Ask for real photos</Link> before you buy.
              </p>
            ) : (
              <p>The item in the photos is the exact one you&apos;ll receive.</p>
            )}
            {tier && <p>Sent as: <strong>{tier.label}</strong> ({tier.description}).</p>}
            <p>Dispatched from {site.location} within 2 business days. <Link prefetch={false} href="/shipping" className="underline">Shipping policy</Link></p>
          </div>
        </div>
      </div>
      {site.checkoutOpen && p.price !== null && sellsOnSite(p) && (
        <StickyBuy price={formatAUD(p.price)}>
          <AddToCart units={unitsOf(p)} name={p.name} />
        </StickyBuy>
      )}
      {related.length > 0 && (
        <section className="space-y-4 pt-6">
          <h2 className="text-2xl font-bold">You might also like</h2>
          <ProductGrid products={related} />
        </section>
      )}
      <RecentlyViewed
        current={{
          slug: slugOf(p),
          name: [p.name, p.number].filter(Boolean).join(" "),
          price: p.price === null ? null : formatAUD(p.price),
          image: p.images[0] && sized(p.images[0], 200),
        }}
      />
      {/* Google requires an image for product results: items with no photo yet skip the Product markup. */}
      {p.images.length > 0 && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: toJsonLd(jsonLd) }} />
      )}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: toJsonLd(breadcrumbs) }} />
    </div>
  );
}

/**
 * "Questions about this card?": email with the item name and SKU already filled in, or an Instagram DM.
 * Saves the buyer typing out which card they mean.
 */
function AskAbout({ p }: { p: Product }) {
  const name = [p.name, p.number].filter(Boolean).join(" ");
  const subject = `Question about ${name} (${p.sku})`;
  const body = `Hi, I have a question about ${name} (${p.sku}): ${productUrl(p)}\n\n`;
  return (
    <p className="text-sm">
      <span className="text-muted">Questions about this {/card/i.test(p.type) ? "card" : "item"}?</span>{" "}
      {site.supportEmail && (
        <>
          <a href={`mailto:${site.supportEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`} className="font-medium underline underline-offset-2 hover:text-brand">
            Email us
          </a>
          {" or "}
        </>
      )}
      <a href={`https://ig.me/m/${site.instagram}`} className="font-medium underline underline-offset-2 hover:text-brand" rel="noopener">
        message us on Instagram
      </a>
      .
    </p>
  );
}
