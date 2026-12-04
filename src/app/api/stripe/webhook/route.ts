import { NextResponse } from "next/server";
import { completeOrder, releaseOrder } from "@/lib/orders";
import { verifyStripeSignature } from "@/lib/stripe";

export const dynamic = "force-dynamic";

type Event = { type: string; data: { object: { id: string; metadata?: { skus?: string; prev?: string } } } };

/** Stripe webhook: checkout.session.completed / async_payment_succeeded -> Sold; checkout.session.expired -> back on sale. */
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  const payload = await req.text();
  if (!secret || !(await verifyStripeSignature(payload, req.headers.get("stripe-signature"), secret))) {
    return NextResponse.json({ error: "bad signature" }, { status: 400 });
  }
  const event = JSON.parse(payload) as Event;
  try {
    if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
      await completeOrder(event.data.object.id);
    } else if (event.type === "checkout.session.expired") {
      await releaseOrder(event.data.object);
    }
  } catch (e) {
    console.error("[stripe webhook]", event.type, e);
    // 500 makes Stripe retry later (e.g. if the Sheet was busy).
    return NextResponse.json({ error: "processing failed" }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}
