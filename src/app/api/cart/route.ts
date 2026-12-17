import { NextResponse } from "next/server";
import { getProducts, sellsOnSite, slugOf } from "@/lib/catalogue";
import { shippingFillers } from "@/lib/fillers";
import { sized } from "@/lib/images";
import { quoteCart } from "@/lib/orders";

export const dynamic = "force-dynamic";

/** The drawer only shows prices; checkout re-reads the Sheet before charging, so 30 s old is fine here. */
const CART_MAX_AGE_MS = 30_000;

/** GET /api/cart?skus=P001,S002 -> live prices, postage, what's no longer available, and items that unlock free postage. */
export async function GET(req: Request) {
  const skus = (new URL(req.url).searchParams.get("skus") ?? "").split(",");
  try {
    const { lines, subtotal, tier, shipping, freeShipping, freeOver, total, gst, unavailable } = await quoteCart(skus, { maxAgeMs: CART_MAX_AGE_MS });
    const gap = !freeShipping && freeOver > 0 && subtotal > 0 ? freeOver - subtotal : 0;
    const fillers = gap
      ? shippingFillers((await getProducts().catch(() => [])).filter((p) => sellsOnSite(p)), gap, lines.map((l) => l.sku), slugOf).map((f) => ({
          ...f,
          image: f.image && sized(f.image, 200),
        }))
      : [];
    return NextResponse.json({ lines, subtotal, tier: tier.label, shipping, freeShipping, freeOver, total, gst, unavailable, fillers });
  } catch {
    return NextResponse.json({ error: "Couldn't load the cart. Try again in a minute." }, { status: 502 });
  }
}
