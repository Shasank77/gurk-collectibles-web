import { NextResponse } from "next/server";
import { quoteCart } from "@/lib/orders";

export const dynamic = "force-dynamic";

/** GET /api/cart?skus=P001,S002 -> live prices, postage and what's no longer available. */
export async function GET(req: Request) {
  const skus = (new URL(req.url).searchParams.get("skus") ?? "").split(",");
  try {
    const { lines, subtotal, tier, shipping, freeShipping, freeOver, total, gst, unavailable } = await quoteCart(skus);
    return NextResponse.json({ lines, subtotal, tier: tier.label, shipping, freeShipping, freeOver, total, gst, unavailable });
  } catch {
    return NextResponse.json({ error: "Couldn't load the cart. Try again in a minute." }, { status: 502 });
  }
}
