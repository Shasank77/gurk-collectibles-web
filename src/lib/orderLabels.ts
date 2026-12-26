/**
 * Website orders for the admin Orders page: turning a Stripe Checkout session into an order, the sender address,
 * and the MyPost Business CSV (free order import: upload it in MyPost Business, check the parcels, pay, print).
 */
import { isHighValue, requiredTier, shippingTiers, type ShippingTier } from "@/lib/shipping";

type Addr = { line1?: string | null; line2?: string | null; city?: string | null; state?: string | null; postal_code?: string | null; country?: string | null };

export type StripeSession = {
  id: string;
  created: number;
  livemode?: boolean;
  payment_status: string;
  amount_total: number | null;
  customer_details?: { name?: string | null; email?: string | null; phone?: string | null };
  collected_information?: { shipping_details?: { name?: string | null; address?: Addr } | null } | null;
  shipping_details?: { name?: string | null; address?: Addr } | null;
  shipping_cost?: { amount_total: number } | null;
  line_items?: { data: { description?: string; amount_total: number; amount_subtotal?: number; price?: { product?: { metadata?: { sku?: string } } | string } }[] };
  metadata?: { skus?: string; prev?: string; tier?: string };
  payment_intent?: { id: string; metadata?: Record<string, string>; latest_charge?: { amount_refunded?: number } | string | null } | string | null;
  custom_fields?: { key: string; text?: { value?: string | null } | null; dropdown?: { value?: string | null } | null }[];
};

/** Stripe Checkout custom fields (max 3): "is this a gift?" and a note to print on the packing slip. */
export const GIFT_FIELDS = [
  {
    key: "gift",
    label: { type: "custom", custom: "Is this a gift?" },
    type: "dropdown",
    optional: true,
    dropdown: {
      options: [
        { label: "Yes, leave prices off the packing slip", value: "yes" },
        { label: "No", value: "no" },
      ],
    },
  },
  {
    key: "giftnote",
    label: { type: "custom", custom: "Gift note to include (optional)" },
    type: "text",
    optional: true,
    text: { maximum_length: 200 },
  },
];

/** The buyer's gift choices from a completed session. */
export function giftOf(s: Pick<StripeSession, "custom_fields">): { isGift: boolean; note: string } {
  const f = (k: string) => s.custom_fields?.find((c) => c.key === k);
  const note = (f("giftnote")?.text?.value ?? "").trim();
  return { isGift: f("gift")?.dropdown?.value === "yes" || note.length > 0, note };
}

export type Order = {
  id: string;
  /** Short reference for labels and the Parcel proof folder, e.g. GC-1A2B3C4D. */
  ref: string;
  created: number;
  test: boolean;
  name: string;
  email: string;
  phone: string;
  address: { line1: string; line2: string; suburb: string; state: string; postcode: string };
  items: { sku: string; name: string; price: number }[];
  itemsTotal: number;
  shippingPaid: number;
  total: number;
  tier: ShippingTier;
  highValue: boolean;
  paymentIntent: string | null;
  shipped: { on: string; tracking: string } | null;
  gift: { isGift: boolean; note: string };
  /** Dollars refunded in Stripe (0 when none, or when the charge wasn't loaded). */
  refunded: number;
  /** When the buyer asked to cancel from My account (YYYY-MM-DD), else "". */
  cancelRequested: string;
  /** SKUs that were Listed (live on eBay) when the website sold them: their eBay listings need ending (rule C5). */
  wasListed: string[];
};

/** Where shipped-state lives: the order's PaymentIntent metadata (no extra storage needed). */
export const SHIPPED_KEY = "gurk_shipped";
export const TRACKING_KEY = "gurk_tracking";
export const CANCEL_KEY = "gurk_cancel_req";

export const trackingUrl = (tracking: string) => `https://auspost.com.au/mypost/track/details/${encodeURIComponent(tracking)}`;

export type OrderStatus = "refunded" | "part-refunded" | "shipped" | "cancel-requested" | "packing";

/** Where an order is up to, for the buyer's My account page. */
export function orderStatus(o: Pick<Order, "refunded" | "total" | "shipped" | "cancelRequested">): { id: OrderStatus; label: string } {
  if (o.refunded > 0 && o.refunded >= o.total - 0.005) return { id: "refunded", label: "Cancelled and refunded" };
  if (o.refunded > 0) return { id: "part-refunded", label: o.shipped ? "Shipped, part refunded" : "Part refunded" };
  if (o.shipped) return { id: "shipped", label: `Shipped ${o.shipped.on}` };
  if (o.cancelRequested) return { id: "cancel-requested", label: "Cancellation requested" };
  return { id: "packing", label: "Paid, being packed" };
}

export const orderRef = (sessionId: string) => `GC-${sessionId.slice(-8).toUpperCase()}`;

/** Checkout keeps each SKU's status from before it was reserved ("skus" and "prev", same order). */
export function wasListedOn(m: { skus?: string; prev?: string } | undefined): string[] {
  const skus = (m?.skus ?? "").split(",");
  const prev = (m?.prev ?? "").split("|");
  return skus.filter((sku, i) => sku && prev[i] === "Listed");
}

export function toOrder(s: StripeSession): Order {
  const ship = s.collected_information?.shipping_details ?? s.shipping_details ?? null;
  const a = ship?.address ?? {};
  const skus = (s.metadata?.skus ?? "").split(",").filter(Boolean);
  const items = (s.line_items?.data ?? []).map((l, i) => {
    const product = l.price?.product;
    const sku = (typeof product === "object" && product?.metadata?.sku) || skus[i] || "";
    return { sku, name: l.description ?? sku, price: l.amount_total / 100 };
  });
  // Tier and high value are judged on item prices before any promo code, as checkout did.
  const before = (s.line_items?.data ?? []).reduce((t, l) => t + (l.amount_subtotal ?? l.amount_total), 0) / 100;
  const pi = typeof s.payment_intent === "object" && s.payment_intent ? s.payment_intent : null;
  const on = pi?.metadata?.[SHIPPED_KEY] ?? "";
  return {
    id: s.id,
    ref: orderRef(s.id),
    created: s.created * 1000,
    test: s.livemode === false,
    name: ship?.name ?? s.customer_details?.name ?? "",
    email: s.customer_details?.email ?? "",
    phone: s.customer_details?.phone ?? "",
    address: {
      line1: a.line1 ?? "",
      line2: a.line2 ?? "",
      suburb: a.city ?? "",
      state: (a.state ?? "").toUpperCase(),
      postcode: a.postal_code ?? "",
    },
    items,
    itemsTotal: Math.round(items.reduce((t, l) => t + l.price, 0) * 100) / 100,
    shippingPaid: (s.shipping_cost?.amount_total ?? 0) / 100,
    total: (s.amount_total ?? 0) / 100,
    // Checkout records the tier it charged for; older orders have only the value to go by.
    tier: shippingTiers.find((t) => t.id === s.metadata?.tier) ?? requiredTier(before),
    highValue: isHighValue(before),
    paymentIntent: pi?.id ?? (typeof s.payment_intent === "string" ? s.payment_intent : null),
    shipped: on ? { on, tracking: pi?.metadata?.[TRACKING_KEY] ?? "" } : null,
    gift: giftOf(s),
    refunded: typeof pi?.latest_charge === "object" && pi.latest_charge ? (pi.latest_charge.amount_refunded ?? 0) / 100 : 0,
    cancelRequested: pi?.metadata?.[CANCEL_KEY] ?? "",
    wasListed: wasListedOn(s.metadata),
  };
}

export type Sender = { name: string; line1: string; suburb: string; state: string; postcode: string; phone: string; email: string };

/**
 * SENDER_ADDRESS (Cloudflare variable): "Name | Street | Suburb | State | Postcode | Phone | Email", phone and email
 * optional. Null when missing or incomplete.
 */
export function parseSender(v: string | undefined): Sender | null {
  const p = String(v ?? "").split("|").map((x) => x.trim());
  const [name, line1, suburb, state, postcode, phone = "", email = ""] = p;
  if (!name || !line1 || !suburb || !/^[A-Z]{2,3}$/i.test(state ?? "") || !/^\d{4}$/.test(postcode ?? "")) return null;
  return { name, line1, suburb, state: state.toUpperCase(), postcode, phone: phone.replace(/\D/g, ""), email };
}

/** Australian phone as digits, +61 4xx -> 04xx (MyPost wants 10 digits). */
export function auPhone(v: string): string {
  const d = v.replace(/\D/g, "");
  return d.startsWith("61") && d.length === 11 ? `0${d.slice(2)}` : d;
}

const cell = (v: string | number) => {
  const s = String(v ?? "");
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const cut = (s: string, n: number) => s.slice(0, n);

/** MyPost Business "Import orders" columns (domestic template). */
export const MYPOST_HEADER = [
  "Send From Name", "Send From Business Name", "Send From Address Line 1", "Send From Suburb", "Send From State", "Send From Postcode",
  "Send From Phone Number", "Send from Email Address",
  "Deliver To Name", "Deliver To Address Line 1", "Deliver to Address Line 2", "Deliver To Suburb", "Deliver To State", "Deliver To Postcode",
  "Deliver To Phone Number", "Deliver To Email Address",
  "Item Packaging Type", "Item Delivery Service", "Item Description", "Item weight", "Item length", "Item width", "Item height",
  "Signature on Delivery", "Extra Cover Amount", "Additional Label Information 1",
];

export type ParcelDefaults = { packaging: string; weightKg: number };

/** Packaging and weight for every row; change them in MyPost before paying if a parcel differs. */
export function parcelDefaults(env: Record<string, string | undefined> = process.env): ParcelDefaults {
  const w = Number(env.PARCEL_WEIGHT_KG);
  return { packaging: (env.PARCEL_PACKAGING ?? "AP_SATCHEL_S").trim().toUpperCase(), weightKg: Number.isFinite(w) && w > 0 && w < 22 ? w : 0.5 };
}

/**
 * One row per parcel order (letters go in the post with a stamp, so they're left out). High-value orders get
 * Signature on Delivery and Extra Cover for the items' value (rule from PR 31).
 */
export function mypostCsv(orders: Order[], sender: Sender, d: ParcelDefaults = parcelDefaults()): string {
  const rows = orders
    .filter((o) => o.tier.id !== "letter")
    .map((o) => [
      cut(sender.name, 35), "", cut(sender.line1, 40), cut(sender.suburb, 30), sender.state, sender.postcode, sender.phone, cut(sender.email, 50),
      cut(o.name, 35), cut(o.address.line1, 40), cut(o.address.line2, 40), cut(o.address.suburb, 40), o.address.state, o.address.postcode,
      auPhone(o.phone), cut(o.email, 50),
      d.packaging, "PP", cut(`Trading cards ${o.ref}`, 50), d.weightKg, "", "", "",
      o.highValue ? "YES" : "NO", o.highValue ? Math.min(Math.ceil(o.itemsTotal), 5000) : "", o.ref,
    ]);
  return [MYPOST_HEADER, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}
