import "server-only";
import { stripe } from "@/lib/stripe";
import { CANCEL_KEY, SHIPPED_KEY, TRACKING_KEY, toOrder, type Order, type StripeSession } from "@/lib/orderLabels";
import { writeSheet } from "@/lib/inventory/write";
import { MAILED_KEY, shippedEmail, shippedEmailOn, shouldMail } from "@/lib/shippedEmail";

const EXPAND = ["data.line_items.data.price.product", "data.payment_intent.latest_charge"];

/**
 * Paid website orders from Stripe, newest first (the last `limit` completed checkouts). With `email`, only that
 * buyer's orders (Stripe matches the email as typed at checkout).
 */
export async function listOrders(limit = 50, email?: string): Promise<Order[]> {
  const filter = { status: "complete", ...(email && { customer_details: { email } }) };
  try {
    const page = await stripe<{ data: StripeSession[] }>("GET", "checkout/sessions", { ...filter, limit, expand: EXPAND });
    return page.data.filter((s) => s.payment_status === "paid").map(toOrder);
  } catch {
    // If Stripe refuses the nested expand on a list, fetch each order on its own.
    const page = await stripe<{ data: StripeSession[] }>("GET", "checkout/sessions", { ...filter, limit: Math.min(limit, 25) });
    const orders = await Promise.all(page.data.filter((s) => s.payment_status === "paid").map((s) => getOrder(s.id)));
    return orders.filter((o): o is Order => o !== null);
  }
}

export async function getOrder(id: string): Promise<Order | null> {
  if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(id)) return null;
  const s = await stripe<StripeSession>("GET", `checkout/sessions/${id}`, {
    expand: ["line_items.data.price.product", "payment_intent.latest_charge"],
  }).catch(() => null);
  return s && s.payment_status === "paid" ? toOrder(s) : null;
}

/**
 * SKUs held by checkouts that are still open (not paid, not expired), upper case. A Reserved row that isn't in here
 * is stuck: its checkout ended without the row going back on sale.
 */
export async function openCheckoutSkus(): Promise<Set<string>> {
  const page = await stripe<{ data: { metadata?: { skus?: string } }[] }>("GET", "checkout/sessions", { status: "open", limit: 100 });
  return new Set(page.data.flatMap((s) => (s.metadata?.skus ?? "").split(",").map((x) => x.trim().toUpperCase()).filter(Boolean)));
}

/** Records shipping on the order's PaymentIntent (blank `on` clears it, i.e. back to "to ship"). */
export async function setShipped(paymentIntent: string, on: string, tracking: string) {
  await stripe("POST", `payment_intents/${paymentIntent}`, { metadata: { [SHIPPED_KEY]: on, [TRACKING_KEY]: on ? tracking : "" } });
  if (on) await mailShipped(paymentIntent, tracking);
}

/** Notes the buyer's cancellation request on the order (date, YYYY-MM-DD). */
export async function setCancelRequested(paymentIntent: string, on: string) {
  await stripe("POST", `payment_intents/${paymentIntent}`, { metadata: { [CANCEL_KEY]: on } });
}

/**
 * Emails the buyer that their order is on its way, with the tracking link (see lib/shippedEmail). Never throws: a
 * failed email mustn't undo "Mark shipped". Returns what happened, for logs.
 */
export async function mailShipped(paymentIntent: string, tracking: string): Promise<"sent" | "skipped" | "off" | "failed"> {
  if (!shippedEmailOn()) return "off";
  try {
    const page = await stripe<{ data: StripeSession[] }>("GET", "checkout/sessions", {
      payment_intent: paymentIntent,
      limit: 1,
      expand: ["data.line_items.data.price.product", "data.payment_intent"],
    });
    const s = page.data.find((x) => x.payment_status === "paid");
    if (!s) return "skipped";
    const o = toOrder(s);
    const pi = typeof s.payment_intent === "object" && s.payment_intent ? s.payment_intent : null;
    if (!shouldMail(o.email, tracking, pi?.metadata?.[MAILED_KEY])) return "skipped";
    await writeSheet({ action: "mail", to: o.email.trim(), ...shippedEmail(o, tracking) });
    await stripe("POST", `payment_intents/${paymentIntent}`, { metadata: { [MAILED_KEY]: tracking || "-" } });
    return "sent";
  } catch (e) {
    console.error("Shipped email not sent:", (e as Error).message);
    return "failed";
  }
}
