import type { Metadata } from "next";
import Link from "next/link";
import { ProductGrid } from "@/components/ProductCard";
import { getProducts, productUrl } from "@/lib/catalogue";
import { giftSections } from "@/lib/giftGuide";
import { christmasLine, deliveryEstimate } from "@/lib/delivery";
import { freeShippingOver } from "@/lib/checkout";
import { site } from "@/lib/site";
import { jsonLd } from "@/lib/jsonLd";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pokémon Christmas gift guide",
  description:
    "Pokémon card gift ideas for Christmas in Australia: stocking fillers under $20, gifts under $50, sealed boxes to open and graded slabs. Shipped from Grafton NSW.",
  alternates: { canonical: "/gifts" },
};

export default async function Gifts() {
  const sections = giftSections(await getProducts());
  const delivery = deliveryEstimate(new Date());
  const free = freeShippingOver();
  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Pokémon Christmas gift guide",
    itemListElement: sections
      .flatMap((s) => s.items)
      .slice(0, 30)
      .map((p, i) => ({ "@type": "ListItem", position: i + 1, url: productUrl(p) })),
  };
  return (
    <div className="space-y-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(itemList) }} />
      <div className="space-y-3 max-w-2xl">
        <h1 className="text-3xl sm:text-4xl font-bold">Pokémon Christmas gift guide</h1>
        <p className="text-muted">
          Not sure what to get the Pokémon fan in your life? Here are our picks by budget, all in stock in Grafton NSW
          and posted within 2 business days{free > 0 ? `, with free postage on orders over $${free}` : ""}.
        </p>
        {delivery.christmasDaysLeft !== null && <p className="font-medium text-brand">{christmasLine(delivery.christmasDaysLeft)}</p>}
        <nav className="flex flex-wrap gap-2 pt-1">
          {sections.map((s) => (
            <a key={s.id} href={`#${s.id}`} className="rounded-full border border-border px-4 py-1.5 text-sm hover:border-brand">
              {s.title}
            </a>
          ))}
        </nav>
      </div>
      {sections.map((s) => (
        <section key={s.id} id={s.id} className="space-y-4 scroll-mt-24">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="text-2xl font-semibold">{s.title}</h2>
              <p className="text-sm text-muted">{s.blurb}</p>
            </div>
            <Link prefetch={false} href={s.more} className="py-1 text-sm text-brand underline">
              See all
            </Link>
          </div>
          <ProductGrid products={s.items} />
        </section>
      ))}
      <p className="text-sm text-muted">
        Questions about a gift, or after something specific?{" "}
        <Link prefetch={false} href="/contact" className="underline">
          Ask {site.name}
        </Link>
        .
      </p>
    </div>
  );
}
