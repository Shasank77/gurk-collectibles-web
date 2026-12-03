import Link from "next/link";
import { type Product, slugOf, titleOf } from "@/lib/catalogue";
import { formatAUD } from "@/lib/money";

export function ProductImage({ product, large = false }: { product: Product; large?: boolean }) {
  const src = product.images[0];
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={product.name} loading="lazy" className="w-full aspect-[3/4] object-contain bg-white rounded-lg" />;
  }
  return (
    <div className={`w-full aspect-[3/4] rounded-lg border border-dashed border-border bg-background flex flex-col items-center justify-center text-muted ${large ? "text-base" : "text-xs"}`}>
      <span>Photo coming</span>
      <span className="font-mono">{product.sku}</span>
    </div>
  );
}

export function ProductCard({ product }: { product: Product }) {
  return (
    <Link href={`/product/${slugOf(product)}`} className="group rounded-xl border border-border bg-surface p-3 flex flex-col gap-2 hover:border-brand">
      <ProductImage product={product} />
      <div className="flex-1">
        <p className="font-medium leading-snug group-hover:text-brand">{product.name}</p>
        <p className="text-xs text-muted">{[product.set, product.number].filter(Boolean).join(" · ")}</p>
        <p className="sr-only">{titleOf(product)}</p>
      </div>
      <div className="flex items-baseline justify-between">
        <span className="font-semibold">{product.price === null ? "Make an offer" : formatAUD(product.price)}</span>
        <span className="text-xs text-muted">{product.condition}</span>
      </div>
    </Link>
  );
}

export function ProductGrid({ products }: { products: Product[] }) {
  if (products.length === 0) {
    return <p className="text-muted">Nothing here right now. New stock is added every week.</p>;
  }
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
      {products.map((p) => <ProductCard key={p.sku} product={p} />)}
    </div>
  );
}
