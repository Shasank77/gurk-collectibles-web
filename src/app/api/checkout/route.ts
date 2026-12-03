import { NextResponse } from "next/server";
import { startCheckout } from "@/lib/orders";
import { site } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!site.checkoutOpen) return NextResponse.json({ error: "Checkout isn't open yet." }, { status: 403 });
  const body = (await req.json().catch(() => ({}))) as { skus?: unknown };
  const skus = Array.isArray(body.skus) ? body.skus.map(String) : [];
  try {
    const out = await startCheckout(skus);
    return NextResponse.json(out, { status: "error" in out ? 409 : 200 });
  } catch (e) {
    console.error("[checkout]", e);
    return NextResponse.json({ error: "Checkout couldn't start. Please try again." }, { status: 502 });
  }
}
