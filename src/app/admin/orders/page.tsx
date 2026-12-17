import type { Metadata } from "next";
import Link from "next/link";
import { shipOrder } from "./actions";
import { listOrders } from "@/lib/adminOrders";
import { parseSender, type Order } from "@/lib/orderLabels";
import { formatAUD } from "@/lib/money";
import { HIGH_VALUE_CHECK } from "@/lib/shipping";
import { postBy, postByState, shortDay } from "@/lib/postBy";
import { sydneyDay } from "@/lib/sales";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Orders" };

type Props = { searchParams: Promise<{ show?: string; msg?: string }> };

const btn = "rounded-full border border-border px-4 py-1.5 text-sm hover:border-brand";
const when = (ms: number) =>
  new Date(ms).toLocaleString("en-AU", { timeZone: "Australia/Sydney", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

function PostBy({ o }: { o: Order }) {
  const by = shortDay(postBy(o.created));
  const state = postByState(o.created, sydneyDay());
  if (state === "late") return <p className="rounded-lg bg-red-500/15 text-red-300 px-3 py-2 text-sm">Late: this was due in the post by {by}.</p>;
  if (state === "due") return <p className="rounded-lg bg-amber-400/15 text-amber-300 px-3 py-2 text-sm">Post today ({by}).</p>;
  return <p className="text-sm text-muted">Post by {by}.</p>;
}

function OrderCard({ o, show }: { o: Order; show: string }) {
  const blocked = Boolean(o.cancelRequested) || o.refunded > 0;
  return (
    <div className={`rounded-xl border p-4 space-y-3 ${o.highValue && !o.shipped ? "border-amber-400" : "border-border"}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold">
          {o.ref} · {o.name}
          {o.test && <span className="ml-2 text-xs rounded-full border border-border px-2 py-0.5 text-muted">test</span>}
        </p>
        <p className="text-sm text-muted">{when(o.created)}</p>
      </div>
      <div className="grid sm:grid-cols-2 gap-3 text-sm">
        <div>
          <p>{o.address.line1}</p>
          {o.address.line2 && <p>{o.address.line2}</p>}
          <p>
            {o.address.suburb} {o.address.state} {o.address.postcode}
          </p>
          <p className="text-muted">{[o.phone, o.email].filter(Boolean).join(" · ")}</p>
        </div>
        <div>
          <ul>
            {o.items.map((l, i) => (
              <li key={i} className="flex justify-between gap-2">
                <span className="truncate">
                  <span className="font-mono text-xs text-muted">{l.sku}</span> {l.name}
                </span>
                <span className="tabular-nums">{formatAUD(l.price)}</span>
              </li>
            ))}
          </ul>
          <p className="text-muted">
            Send as: <strong className="text-foreground">{o.tier.label}</strong> · total paid {formatAUD(o.total)}
          </p>
        </div>
      </div>
      {o.gift.isGift && (
        <p className="rounded-lg bg-brand/15 px-3 py-2 text-sm">
          🎁 Gift: packing slip prints without prices.{o.gift.note && <> Note: &ldquo;{o.gift.note}&rdquo;</>}
        </p>
      )}
      {o.cancelRequested && !o.shipped && o.refunded === 0 && (
        <p className="rounded-lg bg-red-500/15 text-red-300 px-3 py-2 text-sm">
          ✋ Buyer asked to cancel on {o.cancelRequested}. Don&apos;t post it: refund in Stripe (Payments → this payment → Refund) and set the items back to Listed.
        </p>
      )}
      {o.refunded > 0 && <p className="rounded-lg bg-surface px-3 py-2 text-sm text-muted">Refunded {formatAUD(o.refunded)} in Stripe.</p>}
      {o.highValue && !o.shipped && <p className="rounded-lg bg-amber-400/15 text-amber-300 px-3 py-2 text-sm">⚠ {HIGH_VALUE_CHECK}</p>}
      {!o.shipped && !blocked && <PostBy o={o} />}
      {!o.shipped && o.wasListed.length > 0 && (
        <p className="rounded-lg bg-amber-400/15 text-amber-300 px-3 py-2 text-sm">
          Was Listed on eBay when it sold here: end the eBay listing for {o.wasListed.join(", ")} if you haven&apos;t (rule C5).
        </p>
      )}
      {o.shipped ? (
        <form action={shipOrder} className="flex flex-wrap items-center gap-3 text-sm">
          <input type="hidden" name="id" value={o.id} />
          <input type="hidden" name="show" value={show} />
          <span className="text-emerald-400">
            Shipped {o.shipped.on}
            {o.shipped.tracking && (
              <>
                {" "}
                ·{" "}
                <a className="underline" href={`https://auspost.com.au/mypost/track/details/${encodeURIComponent(o.shipped.tracking)}`}>
                  {o.shipped.tracking}
                </a>
              </>
            )}
          </span>
          <Link prefetch={false} href={`/admin/orders/print/${o.id}`} className={btn}>
            Print again
          </Link>
          <button name="op" value="undo" className={btn}>
            Undo
          </button>
        </form>
      ) : (
        <form action={shipOrder} className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="id" value={o.id} />
          <input type="hidden" name="show" value={show} />
          <Link prefetch={false} href={`/admin/orders/print/${o.id}`} className="rounded-full bg-brand text-brand-ink px-4 py-1.5 text-sm font-medium">
            Print label + packing slip
          </Link>
          <input
            name="tracking"
            placeholder={o.tier.id === "letter" ? "No tracking (letter)" : "Tracking number"}
            className="rounded-lg border border-border bg-background px-3 py-1.5 text-base w-full sm:w-52"
          />
          <input
            name="postage"
            inputMode="decimal"
            placeholder="Postage paid $"
            aria-label="Postage you paid"
            className="rounded-lg border border-border bg-background px-3 py-1.5 text-base w-full sm:w-36"
          />
          {o.tier.id !== "letter" && (
            <label className="flex items-center gap-1.5 text-sm">
              <input type="checkbox" name="photo" required className="h-4 w-4" /> Parcel photo saved
            </label>
          )}
          <button className={btn}>Mark shipped</button>
        </form>
      )}
    </div>
  );
}

export default async function Orders({ searchParams }: Props) {
  const { show = "toship", msg } = await searchParams;
  let orders: Order[] = [];
  let error = "";
  try {
    orders = await listOrders();
  } catch (e) {
    error = (e as Error).message;
  }
  const toShip = orders.filter((o) => !o.shipped);
  const list = show === "shipped" ? orders.filter((o) => o.shipped) : show === "all" ? orders : toShip;
  const parcels = toShip.filter((o) => o.tier.id !== "letter").length;
  const sender = parseSender(process.env.SENDER_ADDRESS);
  const proofUrl = process.env.PARCEL_PROOF_URL?.trim();

  return (
    <div className="space-y-5 max-w-3xl">
      <div>
        <h1 className="text-3xl font-bold">Orders</h1>
        <p className="text-sm text-muted mt-1">Paid website orders from Stripe, newest first.</p>
      </div>
      {msg && <p className="rounded-lg border border-border bg-surface p-3 text-sm">{msg}</p>}
      {error && <p className="rounded-lg border border-brand p-3 text-sm">Couldn&apos;t load orders: {error}</p>}

      <div className="rounded-xl border border-border p-4 text-sm space-y-2">
        <p>
          <strong>Before posting (rule D5):</strong> photo every packed parcel and save it in Drive{" "}
          {proofUrl ? (
            <a href={proofUrl} className="underline" target="_blank" rel="noreferrer">
              Parcel proof
            </a>
          ) : (
            "Parcel proof"
          )}
          , in a folder named after the order (e.g. GC-1A2B3C4D).
        </p>
        <p className="text-muted">
          Postage: download the file below and upload it in MyPost Business (Import orders), check each parcel, pay and
          print the Australia Post labels there. Letters just need the address label and a stamp.
        </p>
        {sender ? (
          <a href="/admin/orders/mypost-csv" className={`${btn} inline-block`}>
            Download for MyPost Business ({parcels} parcel{parcels === 1 ? "" : "s"})
          </a>
        ) : (
          <p className="text-brand">
            Set SENDER_ADDRESS in Cloudflare to turn on the return address and the MyPost file: Name | Street | Suburb |
            State | Postcode | Phone | Email
          </p>
        )}
      </div>

      <nav className="flex flex-wrap gap-2 text-sm">
        {[
          ["toship", `To ship (${toShip.length})`],
          ["shipped", "Shipped"],
          ["all", "All"],
        ].map(([k, label]) => (
          <Link key={k} prefetch={false} href={`/admin/orders?show=${k}`} className={`${btn} ${show === k ? "border-brand" : ""}`}>
            {label}
          </Link>
        ))}
        {toShip.length > 1 && (
          <Link prefetch={false} href="/admin/orders/print/all" className={btn}>
            Print all labels
          </Link>
        )}
      </nav>

      {!list.length && !error && <p className="text-muted text-sm">{show === "toship" ? "Nothing to ship. 🎉" : "No orders here."}</p>}
      {list.map((o) => (
        <OrderCard key={o.id} o={o} show={show} />
      ))}
    </div>
  );
}
