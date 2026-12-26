import { NextResponse } from "next/server";
import { completeOrder, releaseOrder } from "@/lib/orders";
import { verifyStripeSignature } from "@/lib/stripe";

export const dynamic = "force-dynamic";

type Event = { type: string; livemode?: boolean; data: { object: { id: string; metadata?: { skus?: string; prev?: string; released?: string } } } };

/** Whether the site's Stripe key is a live key (sk_live_ or rk_live_). */
function liveKey(): boolean | null {
  const key = process.env.STRIPE_SECRET_KEY?.trim() ?? "";
  if (/^(sk|rk)_live_/.test(key)) return true;
  if (/^(sk|rk)_test_/.test(key)) return false;
  return null;
}

/**
 * Stripe webhook: checkout.session.completed / async_payment_succeeded -> Sold;
 * checkout.session.expired / async_payment_failed -> back on sale.
 * Events from the other mode (a test event on the live site, or the other way round) are acknowledged and ignored,
 * so a test payment can never mark a real item Sold.
 */
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  const payload = await req.text();
  if (!secret || !(await verifyStripeSignature(payload, req.headers.get("stripe-signature"), secret))) {
    return NextResponse.json({ error: "bad signature" }, { status: 400 });
  }
  const event = JSON.parse(payload) as Event;
  const live = liveKey();
  if (live !== null && typeof event.livemode === "boolean" && event.livemode !== live) {
    return NextResponse.json({ received: true, ignored: "other mode" });
  }
  try {
    if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
      await completeOrder(event.data.object.id);
    } else if (event.type === "checkout.session.expired" || event.type === "checkout.session.async_payment_failed") {
      await releaseOrder(event.data.object);
    }
  } catch (e) {
    console.error("[stripe webhook]", event.type, e);
    // 500 makes Stripe retry later (e.g. if the Sheet was busy).
    return NextResponse.json({ error: "processing failed" }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}
