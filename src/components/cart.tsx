"use client";

import Link from "next/link";
import { Icon } from "@/components/Icon";
import { useEffect, useState, useSyncExternalStore } from "react";
import { track } from "@/components/Analytics";
import { HighValueBadge } from "@/components/HighValueBadge";
import { MAX_ITEMS } from "@/lib/checkout";
import { isHighValue } from "@/lib/shipping";
import { cartSaving } from "@/lib/sales";
import { CHRISTMAS_CUTOFF, deliveryEstimate, sydneyToday } from "@/lib/delivery";
import { RECENT_KEY, leftOffItems, parseRecent, type Recent } from "@/lib/recent";
import { SAVED_KEY } from "@/components/Saved";

const KEY = "gurk-cart";
const EVENT = "gurk-cart-change";
/** Fired with { name } when something is added, so the "Added to cart" panel can show. */
export const ADDED_EVENT = "gurk-cart-added";

function read(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function write(skus: string[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify([...new Set(skus)]));
  } catch {
    // storage blocked: the cart just won't persist
  }
  window.dispatchEvent(new Event(EVENT));
}

export const cart = {
  read,
  add: (sku: string, name?: string) => {
    if (!read().includes(sku)) track("cart_add", { s: sku });
    write([...read(), sku]);
    if (name) window.dispatchEvent(new CustomEvent(ADDED_EVENT, { detail: { name } }));
  },
  remove: (sku: string) => write(read().filter((s) => s !== sku)),
  clear: () => write([]),
};

const HOLD_KEY = "gurk-checkout";
type Hold = { id: string; until: number };

/** The payment page this browser opened last, while its items are still held. Lets Back from Stripe keep the cart. */
const hold = {
  read(): Hold | null {
    try {
      const h = JSON.parse(localStorage.getItem(HOLD_KEY) ?? "null") as Hold | null;
      return h && typeof h.id === "string" && h.until > Date.now() ? h : null;
    } catch {
      return null;
    }
  },
  save(h: Hold) {
    try {
      localStorage.setItem(HOLD_KEY, JSON.stringify(h));
    } catch {
      // storage blocked: Back from Stripe then shows the items as held, as before
    }
  },
  clear() {
    try {
      localStorage.removeItem(HOLD_KEY);
    } catch {
      // nothing to clear
    }
  },
};

type CheckoutReply = { url?: string; id?: string; until?: number; error?: string; unavailable?: string[]; gone?: Gone[] };

/** Opens (or reopens) the Stripe payment page for these items. Resolves only when it couldn't. */
async function openPayment(skus: string[]): Promise<CheckoutReply> {
  track("checkout");
  try {
    const res = await fetch("/api/checkout", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ skus, previous: hold.read()?.id }),
    });
    const out = (await res.json()) as CheckoutReply;
    if (!out.url) return { ...out, error: out.error ?? "Checkout couldn't start." };
    if (out.id && out.until) hold.save({ id: out.id, until: out.until });
    window.location.href = out.url;
    return out;
  } catch {
    return { error: "Checkout couldn't start. Please try again." };
  }
}

/** Runs `cb` when the browser brings this page back from memory (Back button), where a "busy" button would stay stuck. */
function useOnReturn(cb: () => void) {
  useEffect(() => {
    const on = (e: PageTransitionEvent) => e.persisted && cb();
    window.addEventListener("pageshow", on);
    return () => window.removeEventListener("pageshow", on);
  });
}

let snapshot = "[]";
function subscribe(cb: () => void) {
  const on = () => cb();
  window.addEventListener(EVENT, on);
  window.addEventListener("storage", on);
  return () => {
    window.removeEventListener(EVENT, on);
    window.removeEventListener("storage", on);
  };
}
function getSnapshot() {
  const next = JSON.stringify(read());
  if (next !== snapshot) snapshot = next;
  return snapshot;
}

export function useCart(): string[] {
  return JSON.parse(useSyncExternalStore(subscribe, getSnapshot, () => "[]"));
}

/** Bag icon with a count bubble. */
export function CartIcon({ className = "" }: { className?: string }) {
  const items = useCart();
  return (
    <span className={`relative inline-flex ${className}`}>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 7h12l-1 13H7L6 7Z" />
        <path d="M9 7a3 3 0 0 1 6 0" />
      </svg>
      {items.length > 0 && (
        <span className="absolute -top-1.5 -right-2 min-w-[18px] h-[18px] rounded-full bg-brand text-brand-ink text-[11px] font-semibold leading-[18px] text-center px-1">
          {items.length}
        </span>
      )}
      <span className="sr-only">{items.length ? `Cart, ${items.length} item${items.length === 1 ? "" : "s"}` : "Cart"}</span>
    </span>
  );
}

export function CartLink() {
  return (
    <Link prefetch={false} href="/cart" className="hover:text-brand">
      <CartIcon />
    </Link>
  );
}

/**
 * Add to cart for a listing with one or more units (S003, S003-2, ...). Each press adds the next unit not yet
 * in the cart, up to the number available; checkout reserves those exact units.
 */
export function AddToCart({ units, name }: { units: string[]; name?: string }) {
  const items = useCart();
  const inCart = units.filter((u) => items.includes(u)).length;
  const next = units.find((u) => !items.includes(u));
  const btn = "rounded-full bg-brand text-brand-ink px-6 py-3 font-medium";
  if (!inCart) {
    return (
      <>
        <button onClick={() => next && cart.add(next, name)} className={btn}>
          Add to cart
        </button>
        {next && <BuyNow sku={next} others={items.length} />}
      </>
    );
  }
  return (
    <>
      <Link prefetch={false} href="/cart" className={btn}>
        {inCart} in your cart: check out
      </Link>
      {next && (
        <button onClick={() => cart.add(next, name)} className="rounded-full border border-border px-6 py-3 font-medium hover:border-brand">
          Add another ({units.length - inCart} more available)
        </button>
      )}
    </>
  );
}

/**
 * One tap to Stripe for a buyer who just wants this item: adds it to the cart (so nothing is lost if they come
 * back) and opens checkout for the whole cart. With other items already in the cart, the label says so.
 */
function BuyNow({ sku, others }: { sku: string; others: number }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function go() {
    setBusy(true);
    setError("");
    cart.add(sku);
    // This item first, so it's always in the order even when the cart is over the per-order limit.
    const out = await openPayment([sku, ...read().filter((s) => s !== sku)]);
    if (out.url) return;
    setError(out.error ?? "");
    setBusy(false);
  }
  useOnReturn(() => setBusy(false));
  return (
    <span className="inline-flex flex-col gap-1">
      <button onClick={go} disabled={busy} className="rounded-full border border-brand px-6 py-3 font-medium hover:bg-brand/10 disabled:opacity-60">
        {busy ? "Opening secure checkout…" : others ? `Buy now (with ${others} in cart)` : "Buy now"}
      </button>
      {error && (
        <span className="text-xs text-brand">
          {error} <Link prefetch={false} href="/cart" className="underline">Open cart</Link>
        </span>
      )}
    </span>
  );
}

/** After payment: takes the items that were bought out of the cart (anything else stays for the next order). */
export function ClearCart({ skus }: { skus: string[] }) {
  const key = skus.join(",").toUpperCase();
  useEffect(() => {
    const bought = key.split(",").filter(Boolean);
    write(bought.length ? read().filter((s) => !bought.includes(s.toUpperCase())) : []);
    hold.clear();
  }, [key]);
  return null;
}

type Gone = { sku: string; name: string; slug: string };

type Quote = {
  lines: { sku: string; name: string; price: number; was?: number; image?: string }[];
  subtotal: number;
  tier: string;
  shipping: number;
  freeShipping?: boolean;
  freeOver?: number;
  total: number;
  gst: number;
  unavailable: string[];
  /** The unavailable ones we can name, with their sold page. */
  gone?: Gone[];
  /** Items over the per-order limit, left in the cart for the next order. */
  later?: string[];
  /** The buyer's payment page is still open and holding these items. */
  hold?: boolean;
  /** In-stock items that would take the order over the free-postage line. */
  fillers?: { sku: string; name: string; price: number; image?: string; slug: string }[];
  error?: string;
};

type Line = Quote["lines"][number];

/** Units of the same item (S003, S003-2 at the same price) shown as one line with a quantity. */
function groupLines(lines: Line[]) {
  const out = new Map<string, Line & { skus: string[] }>();
  for (const l of lines) {
    const key = `${l.sku.replace(/-\d+$/, "")}|${l.price}`;
    const g = out.get(key);
    if (g) g.skus.push(l.sku);
    else out.set(key, { ...l, skus: [l.sku] });
  }
  return [...out.values()];
}

const aud = (n: number) => new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD" }).format(n);

export function CartView({ testMode }: { testMode: boolean }) {
  const items = useCart();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [gone, setGone] = useState<{ count: number; items: Gone[] }>({ count: 0, items: [] });
  // The last item removed, so a slip of the thumb can be undone.
  const [removed, setRemoved] = useState<{ sku: string; name: string } | null>(null);
  const removeOne = (sku: string, name: string) => {
    cart.remove(sku);
    setRemoved({ sku, name });
  };
  const undo = removed && (
    <p role="status" className="flex items-center justify-between gap-3 rounded-lg border border-border p-3 text-sm">
      <span className="min-w-0 truncate">Removed {removed.name}.</span>
      <button
        onClick={() => {
          cart.add(removed.sku);
          setRemoved(null);
        }}
        className="shrink-0 py-1 font-medium text-brand underline"
      >
        Undo
      </button>
    </p>
  );
  const key = items.join(",");
  useOnReturn(() => setBusy(false));

  // Kept apart from the quote: taking the items out of the cart loads a new quote, which would wipe the message.
  function dropGone(skus: string[], named: Gone[] = []) {
    if (!skus.length) return;
    setGone((g) => ({ count: g.count + skus.length, items: [...g.items, ...named] }));
    write(read().filter((s) => !skus.includes(s.toUpperCase())));
  }

  useEffect(() => {
    if (!key) return;
    let live = true;
    const held = hold.read();
    fetch(`/api/cart?skus=${encodeURIComponent(key)}${held ? `&hold=${encodeURIComponent(held.id)}` : ""}`)
      .then((r) => r.json() as Promise<Quote>)
      .then((q) => {
        if (!live) return;
        if (q.error) setError(q.error);
        else {
          setError("");
          setQuote(q);
          if (held && !q.hold) hold.clear();
          dropGone(q.unavailable, q.gone);
        }
      })
      .catch(() => live && setError("Couldn't load your cart."));
    return () => {
      live = false;
    };
  }, [key]);

  async function checkout() {
    setBusy(true);
    setError("");
    const out = await openPayment(items);
    if (out.url) return;
    if (out.unavailable?.length) {
      const taken = out.unavailable.map((s) => s.toUpperCase());
      dropGone(taken, out.gone ?? quote?.lines.filter((l) => taken.includes(l.sku.toUpperCase())).map((l) => ({ sku: l.sku, name: l.name, slug: "" })));
    } else setError(out.error ?? "");
    setBusy(false);
  }

  if (!items.length) {
    return (
      <div className="space-y-6">
        <GoneNote {...gone} />
        {undo}
        <p className="text-muted">
          Your cart is empty. <Link prefetch={false} href="/shop" className="text-brand underline">Browse the shop</Link>.
        </p>
        <PickUpWhereYouLeftOff />
      </div>
    );
  }
  if (!quote) return <p className="text-muted">{error || "Checking stock and prices…"}</p>;

  return (
    <div className="space-y-4 max-w-xl">
      <GoneNote {...gone} />
      {undo}
      {quote.hold && (
        <p role="status" className="rounded-lg border border-border p-3 text-sm">
          Your payment page is still open and your items are held for you. Press Checkout to go back to it, or change your cart first.
        </p>
      )}
      {!!quote.later?.length && (
        <p role="status" className="rounded-lg border border-brand p-3 text-sm">
          One order holds up to {MAX_ITEMS} items. The items below are in this order, and the other {quote.later.length} stay in your cart for
          the next one.
        </p>
      )}
      <ul className="divide-y divide-border rounded-2xl glass">
        {groupLines(quote.lines).map((g) => (
          <li key={g.skus[0]} className="flex items-center gap-3 p-3">
            {g.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={g.image} alt="" className="w-12 h-16 object-contain card-stage rounded" />
            ) : (
              <div className="w-12 h-16 rounded border border-dashed border-border" />
            )}
            <div className="flex-1 min-w-0">
              <p className="font-medium">{g.name}</p>
              {g.skus.length > 1 && <p className="text-xs text-muted">Qty {g.skus.length} × {aud(g.price)}</p>}
              <button onClick={() => removeOne(g.skus[g.skus.length - 1], g.name)} className="py-1 text-xs text-muted underline">
                {g.skus.length > 1 ? "Remove one" : "Remove"}
              </button>
            </div>
            <span className="tabular-nums text-right">
              {g.was !== undefined && <s className="block text-xs text-muted">{aud(g.was * g.skus.length)}</s>}
              {aud(g.price * g.skus.length)}
            </span>
          </li>
        ))}
      </ul>
      <dl className="grid grid-cols-[1fr_auto] gap-y-1 text-sm tabular-nums">
        <dt>Items</dt><dd>{aud(quote.subtotal)}</dd>
        {cartSaving(quote.lines) > 0 && (
          <>
            <dt className="text-brand font-medium">You save (sale)</dt><dd className="text-brand font-medium">{aud(cartSaving(quote.lines))}</dd>
          </>
        )}
        <dt>Postage: {quote.tier}</dt><dd>{quote.freeShipping ? "Free" : aud(quote.shipping)}</dd>
        <dt className="font-semibold text-base">Total</dt><dd className="font-semibold text-base">{aud(quote.total)}</dd>
        <dt className="text-muted">Includes GST of</dt><dd className="text-muted">{aud(quote.gst)}</dd>
      </dl>
      {/* Straight under the total, above the suggestions, so it's in reach on a phone. */}
      {error && <p className="text-sm text-brand">{error}</p>}
      <button disabled={busy || !quote.lines.length} onClick={checkout} className="w-full rounded-full bg-brand text-brand-ink px-6 py-3 font-medium disabled:opacity-60">
        {busy ? "Opening secure checkout…" : "Checkout"}
      </button>
      <DeliveryLine />
      {isHighValue(quote.subtotal) && <HighValueBadge />}
      {!!quote.freeOver && quote.subtotal > 0 && <PostageBar subtotal={quote.subtotal} freeOver={quote.freeOver} />}
      {!quote.freeShipping && !!quote.fillers?.length && (
        <div className="space-y-2">
          <p className="text-sm font-medium">Any of these gets you free postage:</p>
          <ul className="space-y-2">
            {quote.fillers.map((f) => (
              <li key={f.sku} className="flex items-center gap-3 rounded-xl border border-border p-2">
                {f.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={f.image} alt="" width={40} height={56} loading="lazy" className="w-10 h-14 object-contain rounded" />
                ) : (
                  <span className="w-10 h-14 rounded bg-surface" />
                )}
                <a href={`/product/${f.slug}`} className="flex-1 min-w-0 text-sm truncate hover:underline">
                  {f.name}
                </a>
                <span className="text-sm tabular-nums">{aud(f.price)}</span>
                <button onClick={() => cart.add(f.sku)} className="rounded-full border border-border px-3 py-1 text-xs hover:border-brand">
                  Add
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-xs text-muted">
        Secure payment by Stripe: card, Apple Pay or Google Pay. Have a promo code? Enter it on the payment page. Buying
        a gift? Say so at checkout and we&apos;ll leave prices off the packing slip and include your note. Items
        are held for you for 30 minutes during checkout.
        {testMode && " TEST MODE: use card 4242 4242 4242 4242, any future date and any CVC. No real money moves."}
      </p>
    </div>
  );
}

/** Says which items sold while they sat in the cart, with a link to similar cards. */
function GoneNote({ count, items }: { count: number; items: Gone[] }) {
  if (!count) return null;
  const others = count - items.length;
  return (
    <div role="status" className="rounded-lg border border-brand p-3 text-sm space-y-1">
      <p>Sorry, {count === 1 ? "an item in your cart is" : `${count} items in your cart are`} no longer available:</p>
      <ul className="list-disc pl-5">
        {items.map((g) => (
          <li key={g.sku}>
            {g.name}
            {g.slug && (
              <>
                {" "}(<a href={`/product/${g.slug}`} className="underline">see similar cards</a>)
              </>
            )}
          </li>
        ))}
        {others > 0 && <li>{others === 1 ? "1 item" : `${others} items`} taken off sale</li>}
      </ul>
    </div>
  );
}

/** Progress towards free postage, so the gap reads at a glance. */
/**
 * An empty cart is often someone who came back for a card they were weighing up (or emptied the cart after a
 * failed payment). Show the items they saved or looked at, so they're one tap away instead of a search away.
 */
function PickUpWhereYouLeftOff() {
  const [items, setItems] = useState<Recent[]>([]);
  useEffect(() => {
    try {
      setItems(leftOffItems(parseRecent(localStorage.getItem(SAVED_KEY)), parseRecent(localStorage.getItem(RECENT_KEY))));
    } catch {
      // storage blocked: show nothing extra
    }
  }, []);
  if (!items.length) return null;
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">Pick up where you left off</h2>
      <ul className="flex gap-3 overflow-x-auto pb-2 [scrollbar-width:thin]">
        {items.map((r) => (
          <li key={r.slug} className="w-32 shrink-0">
            <a href={`/product/${r.slug}`} className="block space-y-1 group">
              <span className="block aspect-[3/4] rounded-lg border border-border bg-surface overflow-hidden">
                {r.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.image} alt="" loading="lazy" className="w-full h-full object-contain" />
                )}
              </span>
              <span className="block text-xs leading-snug break-words group-hover:underline">{r.name}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * The same "arrives around" dates as the product page, at the moment of deciding to pay. From the Christmas
 * cut-off to Christmas Eve it also says plainly that the order may not arrive in time.
 */
function DeliveryLine() {
  const now = new Date();
  const { arrives } = deliveryEstimate(now);
  const { m, d } = sydneyToday(now);
  const late = m === CHRISTMAS_CUTOFF.month && d > CHRISTMAS_CUTOFF.day && d <= 24;
  return (
    <div className="text-sm space-y-0.5">
      <p className="flex gap-2">
        <Icon name="truck" size={18} className="mt-px shrink-0 text-brand" />
        <span>Order today, arrives around <strong>{arrives}</strong> with Australia Post.</span>
      </p>
      {late && <p className="text-xs text-muted">Orders placed now may not arrive before Christmas.</p>}
    </div>
  );
}

function PostageBar({ subtotal, freeOver }: { subtotal: number; freeOver: number }) {
  const pct = Math.min(100, Math.round((subtotal / freeOver) * 100));
  const done = subtotal >= freeOver;
  return (
    <div className="space-y-1.5">
      <p className="text-sm text-accent font-medium">
        {done ? "🎉 You've got free postage!" : `Add ${aud(freeOver - subtotal)} more for free postage`}
      </p>
      <div
        className="h-2 rounded-full bg-surface border border-border overflow-hidden"
        role="progressbar"
        aria-label="Progress to free postage"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <div className="h-full rounded-full bg-[image:var(--holo)] transition-[width] duration-500" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
