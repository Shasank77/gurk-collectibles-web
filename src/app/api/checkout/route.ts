import { NextResponse } from "next/server";
import { startCheckout } from "@/lib/orders";
import { site } from "@/lib/site";
import { isTestMode } from "@/lib/stripe";
import { currentEmail } from "@/lib/accountSession";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!site.checkoutOpen) return NextResponse.json({ error: "Checkout isn't open yet." }, { status: 403 });
  const body = (await req.json().catch(() => ({}))) as { skus?: unknown; previous?: unknown };
  const skus = Array.isArray(body.skus) ? body.skus.map(String) : [];
  const previous = typeof body.previous === "string" ? body.previous : null;
  try {
    const out = await startCheckout(skus, await currentEmail().catch(() => null), previous);
    return NextResponse.json(out, { status: "error" in out ? 409 : 200 });
  } catch (e) {
    console.error("[checkout]", e);
    // In Stripe test mode, show the reason so setup problems can be fixed from a screenshot.
    const reason = isTestMode() && e instanceof Error ? ` (${e.message})` : "";
    return NextResponse.json({ error: `Checkout couldn't start. Please try again.${reason}` }, { status: 502 });
  }
}
