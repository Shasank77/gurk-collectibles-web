import "server-only";
import { isPublic, sellsOnSite, toProduct, withSale } from "@/lib/catalogue";
import { priceCart, splitFee, stripeFeeShare, type CartLine, type PricedCart } from "@/lib/checkout";
import { loadInventory } from "@/lib/inventory/source";
import { writeSheet } from "@/lib/inventory/write";
import { stripe } from "@/lib/stripe";
import { site } from "@/lib/site";
import { sized } from "@/lib/images";
import { isHighValue, orderNote } from "@/lib/shipping";
import { GIFT_FIELDS } from "@/lib/orderLabels";

const MAX_ITEMS = 20;

/** Re-reads the Sheet (no cache) and prices the cart from it. Anything sold, reserved or unpriced is dropped. */
/**
 * Live prices for a cart. The cart drawer passes `maxAgeMs` so repeat views reuse a recent Sheet read; checkout leaves it
 * out, so the price and stock it charges for are always read fresh.
 */
export async function quoteCart(
  skus: string[],
  opts: { maxAgeMs?: number } = {},
): Promise<PricedCart & { unavailable: string[]; prev: Record<string, string> }> {
  const wanted = [...new Set(skus.map((s) => s.trim().toUpperCase()).filter(Boolean))].slice(0, MAX_ITEMS);
  const { rows, sales } = await loadInventory(opts);
  const lines: CartLine[] = [];
  const unavailable: string[] = [];
  const prev: Record<string, string> = {};
  for (const sku of wanted) {
    const row = rows.find((r) => r.sku.toUpperCase() === sku);
    const p = row && withSale(toProduct(row), sales);
    if (!row || !p || !isPublic(row) || !sellsOnSite(p) || p.price === null || p.price <= 0) {
      unavailable.push(sku);
      continue;
    }
    lines.push({
      sku: row.sku,
      name: [p.name, p.number].filter(Boolean).join(" ") + (p.sale ? ` (${p.sale.percent}% off)` : ""),
      price: p.price,
      ...(p.wasPrice !== undefined && { was: p.wasPrice }),
      image: p.images[0] && sized(p.images[0], 400, true),
    });
    prev[row.sku] = row.status;
  }
  return { ...priceCart(lines), unavailable, prev };
}

type Session = { id: string; url: string; metadata?: Record<string, string> };

const toCents = (n: number) => Math.round(n * 100);

/**
 * Prices are AUD only. Stripe's Adaptive Pricing can show overseas buyers a converted price in their own currency
 * (and charge a conversion fee); it's switched off on every session here, whatever the Dashboard setting says.
 * Stripe accounts on an API version older than 2024-11-20 don't know that setting, so if Stripe rejects it the
 * session is made again without it (the Dashboard setting then decides).
 */
export async function createAudSession(params: Record<string, unknown>, create: typeof stripe = stripe): Promise<Session> {
  try {
    return await create<Session>("POST", "checkout/sessions", { ...params, adaptive_pricing: { enabled: false } });
  } catch (e) {
    if (e instanceof Error && /adaptive_pricing/i.test(e.message)) return create<Session>("POST", "checkout/sessions", params);
    throw e;
  }
}

/** Creates a Stripe Checkout session and reserves the items in the Sheet so they can't sell twice. */
export async function startCheckout(skus: string[], email?: string | null): Promise<{ url: string } | { error: string; unavailable?: string[] }> {
  const cart = await quoteCart(skus);
  if (cart.unavailable.length) return { error: "Some items just sold or are no longer available.", unavailable: cart.unavailable };
  if (!cart.lines.length) return { error: "Your cart is empty." };

  const session = await createAudSession({
    mode: "payment",
    // Signed-in buyers: fill their account email so the order shows in My account.
    ...(email && { customer_email: email }),
    currency: "aud",
    success_url: `${site.url}/order/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${site.url}/cart`,
    // Stripe's minimum is 30 minutes after it receives the request, so ask for 31 (exactly 30 is rejected
    // once network time is counted). Reserved items return to the shop when it expires.
    expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
    line_items: cart.lines.map((l) => ({
      quantity: 1,
      price_data: {
        currency: "aud",
        unit_amount: toCents(l.price),
        tax_behavior: "inclusive",
        product_data: { name: l.name, metadata: { sku: l.sku }, ...(l.image && { images: [l.image] }) },
      },
    })),
    shipping_address_collection: { allowed_countries: ["AU"] },
    shipping_options: [
      {
        shipping_rate_data: {
          type: "fixed_amount",
          display_name: `${cart.freeShipping ? "Free postage: " : ""}${cart.tier.label} (Australia Post)`,
          fixed_amount: { amount: toCents(cart.shipping), currency: "aud" },
          tax_behavior: "inclusive",
          delivery_estimate: { minimum: { unit: "business_day", value: 2 }, maximum: { unit: "business_day", value: 12 } },
        },
      },
    ],
    phone_number_collection: { enabled: true },
    // Full billing address lets Stripe run address (AVS) checks alongside the CVC check.
    billing_address_collection: "required",
    // Promo codes made in the Stripe Dashboard (Product catalogue → Coupons). Discounts apply to items, not postage,
    // and each line's amount_total is after the discount, so the Sheet records what was really paid.
    ...(site.promoCodes && { allow_promotion_codes: true }),
    // Christmas gifting: buyers can mark the order as a gift (packing slip without prices) and add a note to print.
    custom_fields: GIFT_FIELDS,
    custom_text: {
      submit: { message: "Prices include GST. Dispatched from Grafton NSW within 2 business days. Your tax invoice is on the next page." },
    },
    metadata: { skus: cart.lines.map((l) => l.sku).join(","), prev: cart.lines.map((l) => cart.prev[l.sku]).join("|") },
    payment_intent_data: { description: `Gurk Collectibles order: ${cart.lines.map((l) => l.sku).join(", ")}` },
    // $100+ orders: ask the bank for 3D Secure whenever the card supports it. A fraud dispute on a 3DS-authenticated
    // payment is usually the card issuer's liability, not ours. Smaller orders skip it so checkout stays one step.
    ...(isHighValue(cart.subtotal) && { payment_method_options: { card: { request_three_d_secure: "any" } } }),
  });

  try {
    await Promise.all(cart.lines.map((l) => writeSheet({ action: "update", sku: l.sku, status: "Reserved" })));
  } catch (e) {
    await stripe("POST", `checkout/sessions/${session.id}/expire`).catch(() => undefined);
    throw e;
  }
  return { url: session.url };
}

type CompletedSession = {
  id: string;
  payment_status: string;
  metadata?: { skus?: string; prev?: string };
  line_items?: { data: { amount_total: number; amount_subtotal?: number; price?: { product?: { metadata?: { sku?: string } } } }[] };
  payment_intent?: { latest_charge?: { balance_transaction?: { fee: number } | string | null } | string | null } | string | null;
};

/** The order's actual Stripe fee in dollars, when Stripe has it ready (it varies by payment method). */
function actualFee(s: CompletedSession): number | null {
  const pi = s.payment_intent;
  const charge = pi && typeof pi === "object" ? pi.latest_charge : null;
  const bt = charge && typeof charge === "object" ? charge.balance_transaction : null;
  return bt && typeof bt === "object" && Number.isFinite(bt.fee) ? bt.fee / 100 : null;
}

/** Webhook: paid -> mark each item Sold in the Sheet with its price and Stripe fee share. */
export async function completeOrder(sessionId: string) {
  const s = await stripe<CompletedSession>("GET", `checkout/sessions/${sessionId}`, {
    expand: ["line_items.data.price.product", "payment_intent.latest_charge.balance_transaction"],
  });
  if (s.payment_status !== "paid") return;
  const lines = s.line_items?.data ?? [];
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Australia/Sydney" });
  const fee = actualFee(s);
  // Postage is part of the charge too, so its share of the fee lands on the items (the business pays it either way).
  const shares = fee === null ? null : splitFee(fee, lines.map((l) => l.amount_total / 100));
  // Judged on item prices before any promo code, the same way checkout picked the postage tier.
  const highValue = isHighValue(lines.reduce((a, l) => a + (l.amount_subtotal ?? l.amount_total), 0) / 100);
  await Promise.all(
    lines.map((l, i) => {
      const sku = l.price?.product?.metadata?.sku;
      if (!sku) return undefined;
      const price = l.amount_total / 100;
      return writeSheet({
        action: "update",
        sku,
        status: "Sold",
        soldPrice: price,
        soldDate: today,
        fees: shares ? shares[i] : stripeFeeShare(price, lines.length),
        appendNote: orderNote(s.id, highValue),
      });
    }),
  );
}

/** Webhook: checkout expired unpaid -> put the items back on sale with their earlier status. */
export async function releaseOrder(session: { id: string; metadata?: { skus?: string; prev?: string } }) {
  const skus = (session.metadata?.skus ?? "").split(",").filter(Boolean);
  const prev = (session.metadata?.prev ?? "").split("|");
  await Promise.all(
    skus.map((sku, i) =>
      writeSheet({ action: "update", sku, status: prev[i] === "Listed" ? "Listed" : "In stock" }),
    ),
  );
}
