import Link from "next/link";
import { altOf, type Product, slugOf, titleOf, unitsOf } from "@/lib/catalogue";
import { formatAUD } from "@/lib/money";
import { CARD_SIZES, cardSrcSet, sized } from "@/lib/images";
import { CardBack } from "@/components/CardBack";
import { SaleBadge } from "@/components/SaleBadge";
import { SaveHeart } from "@/components/Saved";
import { postsFree } from "@/lib/checkout";

export function ProductImage({ product, large = false, eager = false }: { product: Product; large?: boolean; eager?: boolean }) {
  const src = product.images[0];
  if (src) {
    return (
      <div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={sized(src, large ? 800 : 400)}
          srcSet={large ? undefined : cardSrcSet(src)}
          sizes={large ? undefined : CARD_SIZES}
          alt={altOf(product, product.stockImage ? (/sealed/i.test(product.type) ? "official product image" : "official card image") : "front")}
          width={large ? 600 : 300}
          height={large ? 800 : 400}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          className="w-full h-auto aspect-[3/4] object-contain card-stage rounded-lg"
        />
        {product.stockImage && <StockBadge />}
        {product.sale && <SaleBadge percent={product.sale.percent} />}
        <GradeBadge product={product} />
      </div>
    );
  }
  // Cards (raw or graded) get a branded card back; sealed product, coins and lots keep the simple placeholder.
  if (/card/i.test(product.type))
    return (
      <div className="relative">
        <CardBack sku={product.sku} large={large} />
        <GradeBadge product={product} />
      </div>
    );
  return (
    <div className={`w-full aspect-[3/4] rounded-lg border border-dashed border-border card-stage flex flex-col items-center justify-center text-muted ${large ? "text-base" : "text-xs"}`}>
      <span>Photo coming soon</span>
      <span className="font-mono">{product.sku}</span>
    </div>
  );
}

/** "PSA 10" pill on graded slabs, so the grade shows before anyone opens the listing. */
function GradeBadge({ product }: { product: Product }) {
  const m = product.condition.match(/\b(PSA|CGC|BGS|Beckett|TAG|ACE)\b.*?(\d+(?:\.\d)?)/i);
  if (!m) return null;
  const label = m[0].replace(/\s+/g, " ").trim();
  return (
    <span className="absolute bottom-2 right-2 rounded-md bg-white text-black text-xs font-bold px-1.5 py-0.5 shadow" title={product.condition}>
      {label}
    </span>
  );
}

/** Small, quiet label so the card art and price stay the focus; the image alt text says "official image" too. */
export function StockBadge() {
  return (
    <span
      className="absolute bottom-1.5 left-1.5 rounded-full bg-black/40 backdrop-blur-sm text-white/80 text-[9px] leading-none font-normal px-1.5 py-[3px]"
      title="Official image, not a photo of this exact copy"
    >
      Stock image
    </span>
  );
}

/** The set under the name, unless the name already says it ("Hot Air Arena Booster Box" in Hot Air Arena). */
export function setLine(p: Pick<Product, "name" | "set">): string {
  return p.set && !p.name.toLowerCase().includes(p.set.toLowerCase()) ? p.set : "";
}

export function ProductCard({ product, eager = false }: { product: Product; eager?: boolean }) {
  const slug = slugOf(product);
  return (
    <div className="relative">
      <Link prefetch={false} href={`/product/${slug}`} className="group glass holo-hover rounded-2xl p-3 flex flex-col gap-3 h-full">
        <ProductImage product={product} eager={eager} />
        <div className="flex-1">
          <p className="font-medium leading-snug break-words">{product.name}</p>
          <p className="text-xs text-muted">
            {product.language === "Japanese" && (
              <span className="mr-1.5 rounded bg-accent/15 text-accent px-1 py-px text-[10px] font-semibold" title="Japanese language">JP</span>
            )}
            {[setLine(product), product.number].filter(Boolean).join(" · ")}
          </p>
          <p className="sr-only">{titleOf(product)}</p>
        </div>
        <div className="flex max-[359px]:flex-wrap items-center justify-between">
          <span className="shrink-0 rounded-full bg-accent/15 text-accent px-2.5 py-0.5 text-sm font-semibold tabular-nums">
            {product.price === null ? "Make an offer" : formatAUD(product.price)}
            {product.wasPrice !== undefined && <s className="ml-1.5 text-xs font-normal text-muted">{formatAUD(product.wasPrice)}</s>}
          </span>
          <span className="min-w-0 truncate text-xs text-muted text-right ml-2">
            {unitsOf(product).length > 1 ? `${unitsOf(product).length} available` : product.condition}
          </span>
        </div>
        {postsFree(product.price) && <p className="-mt-2 text-xs font-medium text-brand">Free postage</p>}
      </Link>
      <SaveHeart
        overlay
        item={{ slug, name: [product.name, product.number].filter(Boolean).join(" "), price: product.price === null ? null : formatAUD(product.price), image: product.images[0] && sized(product.images[0], 200) }}
      />
    </div>
  );
}

export function ProductGrid({ products }: { products: Product[] }) {
  if (products.length === 0) {
    return <p className="text-muted">Nothing here right now. New stock is added every week.</p>;
  }
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
      {/* First row loads straight away; the rest lazily as you scroll. */}
      {products.map((p, i) => <ProductCard key={p.sku} product={p} eager={i < 2} />)}
    </div>
  );
}
