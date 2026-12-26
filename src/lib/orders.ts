import "server-only";
import { isPublic, sellsOnSite, slugOf, toProduct, withSale } from "@/lib/catalogue";
import { MAX_ITEMS, priceCart, splitFee, stripeFeeShare, type CartLine, type PricedCart } from "@/lib/checkout";
import { isKept, isSold } from "@/lib/inventory/metrics";
import { loadInventory } from "@/lib/inventory/source";
import { writeSheet } from "@/lib/inventory/write";
import { stripe } from "@/lib/stripe";
import { site } from "@/lib/site";
import { sized } from "@/lib/images";
import { alwaysTracked, isHighValue, orderNote } from "@/lib/shipping";
import { GIFT_FIELDS } from "@/lib/orderLabels";

const upper = (skus: string[]) => [...new Set(skus.map((s) => s.trim().toUpperCase()).filter(Boolean))];

/** An item that went while it sat in a cart: its name, and once sold its page, which shows similar cards. */
export type GoneItem = { sku: string; name: string; slug: string };

/**
 * Live prices for a cart. The cart drawer passes `maxAgeMs` so repeat views reuse a recent Sheet read; checkout leaves it
 * out, so the price and stock it charges for are always read fresh. Anything sold, reserved or unpriced is dropped, except
 * items in `held`: those are Reserved by this buyer's own open payment page.
 */
export async function quoteCart(
  skus: string[],
  opts: { maxAgeMs?: number; held?: string[] } = {},
): Promise<PricedCart & { unavailable: string[]; gone: GoneItem[]; later: string[]; prev: Record<string, string> }> {
  const all = upper(skus);
  const wanted = all.slice(0, MAX_ITEMS);
  const held = new Set(upper(opts.held ?? []));
  const { rows, sales } = await loadInventory({ maxAgeMs: opts.maxAgeMs });
  const lines: CartLine[] = [];
  const unavailable: string[] = [];
  const gone: GoneItem[] = [];
  const prev: Record<string, string> = {};
  for (const sku of wanted) {
    const row = rows.find((r) => r.sku.toUpperCase() === sku);
    const p = row && withSale(toProduct(row), sales);
    const reserved = row?.status.toLowerCase() === "reserved" && !isSold(row) && !isKept(row);
    if (!row || !p || !(isPublic(row) || (reserved && held.has(sku))) || !sellsOnSite(p) || p.price === null || p.price <= 0) {
      unavailable.push(sku);
      // Name it only when it was for sale, never a row the owner keeps or has taken off the site.
      if (row && p && !isKept(row) && (reserved || (isSold(row) && row.status.toLowerCase() !== "removed"))) {
        gone.push({ sku, name: [p.name, p.number].filter(Boolean).join(" "), slug: reserved ? "" : slugOf(p) });
      }
      continue;
    }
    lines.push({
      sku: row.sku,
      name: [p.name, p.number].filter(Boolean).join(" ") + (p.sale ? ` (${p.sale.percent}% off)` : ""),
      price: p.price,
      ...(p.wasPrice !== undefined && { was: p.wasPrice }),
      image: p.images[0] && sized(p.images[0], 400, true),
      ...(alwaysTracked(p) && { tracked: true }),
    });
    prev[row.sku] = row.status;
  }
  return { ...priceCart(lines), unavailable, gone, later: all.slice(MAX_ITEMS), prev };
}

type Session = { id: string; url: string; status?: string; expires_at?: number; metadata?: Record<string, string> };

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

/** True when the Apps Script is an older version without the reserve/release actions (not redeployed yet). */
export const isOldScript = (e: unknown) => e instanceof Error && /unknown action/i.test(e.message);

type Hold = { ok: true; prev: Record<string, string>; atomic: boolean } | { ok: false; taken: string[] };

/**
 * Reserves the items before payment, all or nothing, under the Apps Script lock, so two buyers can't both pay for the
 * same one-off card. With an Apps Script that hasn't been updated yet, `atomic` is false and the caller reserves
 * the old way after the session is made (checkout keeps working until the new script is deployed).
 */
export async function holdItems(skus: string[], fallbackPrev: Record<string, string>): Promise<Hold> {
  try {
    const out = await writeSheet({ action: "reserve", skus });
    if (out.ok === false || out.taken?.length) return { ok: false, taken: out.taken ?? [] };
    const prev: Record<string, string> = {};
    for (const sku of skus) prev[sku] = out.prev?.[sku.toUpperCase()] ?? fallbackPrev[sku] ?? "In stock";
    return { ok: true, prev, atomic: true };
  } catch (e) {
    if (isOldScript(e)) {
      console.warn("[checkout] Apps Script has no reserve action yet: deploy the new Code.gs");
      return { ok: true, prev: fallbackPrev, atomic: false };
    }
    throw e;
  }
}

/** Puts held items back on sale, but only rows still Reserved (falls back to a plain update on an older script). */
export async function releaseItems(items: { sku: string; prev?: string }[]) {
  const back = items.map((i) => ({ sku: i.sku, status: i.prev === "Listed" ? ("Listed" as const) : ("In stock" as const) }));
  if (!back.length) return;
  try {
    await writeSheet({ action: "release", items: back });
  } catch (e) {
    if (!isOldScript(e)) throw e;
    await Promise.all(back.map((b) => writeSheet({ action: "update", sku: b.sku, status: b.status })));
  }
}

/** Set on a session we cancel ourselves, so Stripe's "expired" notice doesn't release the items a second time. */
const RELEASED = "released";

const skusOf = (s: { metadata?: { skus?: string } }) => upper((s.metadata?.skus ?? "").split(","));

/**
 * The buyer's own payment page from earlier, when it is still open (they pressed Back to the shop). The id is a long
 * random Stripe id that only their browser has. Null when there is none, or it is paid, expired or not ours.
 */
export async function openCheckout(id: string | null | undefined): Promise<Session | null> {
  if (!id || !/^cs_(test|live)_[A-Za-z0-9]{1,200}$/.test(id)) return null;
  const s = await stripe<Session>("GET", `checkout/sessions/${id}`).catch(() => null);
  return s?.status === "open" && s.url && s.metadata?.skus ? s : null;
}

/**
 * Closes an open payment page and puts its items back on sale. Marked as released before it is closed: Stripe then sends
 * "expired", and releasing again at that point could free an item the next buyer has just reserved. Throws (leaving the
 * page and its hold alone) when Stripe won't close it, e.g. because it was paid a moment ago.
 */
export async function cancelCheckout(s: Session): Promise<void> {
  await stripe("POST", `checkout/sessions/${s.id}`, { metadata: { [RELEASED]: "1" } });
  try {
    await stripe("POST", `checkout/sessions/${s.id}/expire`);
  } catch (e) {
    await stripe("POST", `checkout/sessions/${s.id}`, { metadata: { [RELEASED]: "" } }).catch(() => undefined);
    throw e;
  }
  const prev = (s.metadata?.prev ?? "").split("|");
  const items = (s.metadata?.skus ?? "").split(",").filter(Boolean).map((sku, i) => ({ sku, prev: prev[i] }));
  // Nothing else will release these now, so a busy Sheet gets a second try.
  await releaseItems(items).catch(() => releaseItems(items));
}

export type CheckoutResult = { url: string; id: string; until: number } | { error: string; unavailable?: string[]; gone?: GoneItem[] };

const HOLD_SECONDS = 31 * 60;

const opened = (s: Session): CheckoutResult => ({ url: s.url, id: s.id, until: (s.expires_at ?? Math.floor(Date.now() / 1000) + HOLD_SECONDS) * 1000 });

/**
 * Reserves the items in the Sheet (all or nothing) and then creates a Stripe Checkout session for them. `previous` is the
 * buyer's earlier session id: with the same items they go back to that page, otherwise it is closed and a new one made.
 */
export async function startCheckout(skus: string[], email?: string | null, previous?: string | null): Promise<CheckoutResult> {
  const open = await openCheckout(previous);
  if (open) {
    const had = skusOf(open);
    const want = upper(skus).slice(0, MAX_ITEMS);
    if (had.length === want.length && want.every((s) => had.includes(s))) return opened(open);
    await cancelCheckout(open);
  }

  const cart = await quoteCart(skus);
  if (cart.unavailable.length) return { error: "Some items just sold or are no longer available.", unavailable: cart.unavailable, gone: cart.gone };
  if (!cart.lines.length) return { error: "Your cart is empty." };

  const lineSkus = cart.lines.map((l) => l.sku);
  const hold = await holdItems(lineSkus, cart.prev);
  if (!hold.ok) {
    const taken = new Set(hold.taken.map((s) => s.toUpperCase()));
    return {
      error: "Some items were just bought or are being checked out by someone else.",
      unavailable: lineSkus.filter((s) => taken.has(s.toUpperCase())),
    };
  }
  const prev = hold.prev;

  let session: Session;
  try {
    session = await createSession(cart, prev, email);
  } catch (e) {
    if (hold.atomic) await releaseItems(lineSkus.map((sku) => ({ sku, prev: prev[sku] }))).catch(() => undefined);
    throw e;
  }

  if (!hold.atomic) {
    // Older Apps Script: reserve after the session, as before.
    try {
      await Promise.all(lineSkus.map((sku) => writeSheet({ action: "update", sku, status: "Reserved" })));
    } catch (e) {
      await stripe("POST", `checkout/sessions/${session.id}/expire`).catch(() => undefined);
      throw e;
    }
  }
  return opened(session);
}

function createSession(cart: Awaited<ReturnType<typeof quoteCart>>, prev: Record<string, string>, email?: string | null): Promise<Session> {
  return createAudSession({
    mode: "payment",
    // Signed-in buyers: fill their account email so the order shows in My account.
    ...(email && { customer_email: email }),
    currency: "aud",
    success_url: `${site.url}/order/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${site.url}/cart`,
    // Stripe's minimum is 30 minutes after it receives the request, so ask for 31 (exactly 30 is rejected
    // once network time is counted). Reserved items return to the shop when it expires.
    expires_at: Math.floor(Date.now() / 1000) + HOLD_SECONDS,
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
    metadata: { tier: cart.tier.id, skus: cart.lines.map((l) => l.sku).join(","), prev: cart.lines.map((l) => prev[l.sku]).join("|") },
    payment_intent_data: { description: `Gurk Collectibles order: ${cart.lines.map((l) => l.sku).join(", ")}` },
    // $100+ orders: ask the bank for 3D Secure whenever the card supports it. A fraud dispute on a 3DS-authenticated
    // payment is usually the card issuer's liability, not ours. Smaller orders skip it so checkout stays one step.
    ...(isHighValue(cart.subtotal) && { payment_method_options: { card: { request_three_d_secure: "any" } } }),
  });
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

/** Webhook: checkout expired unpaid -> put the items back on sale with their earlier status (only rows still Reserved). */
export async function releaseOrder(session: { id: string; metadata?: { skus?: string; prev?: string; released?: string } }) {
  // We closed this one ourselves and its items are already back (see cancelCheckout).
  if (session.metadata?.[RELEASED]) return;
  const skus = (session.metadata?.skus ?? "").split(",").filter(Boolean);
  const prev = (session.metadata?.prev ?? "").split("|");
  await releaseItems(skus.map((sku, i) => ({ sku, prev: prev[i] })));
}
