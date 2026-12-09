import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requestCancel } from "../../actions";
import { sameEmail } from "@/lib/account";
import { currentEmail } from "@/lib/accountSession";
import { getOrder } from "@/lib/adminOrders";
import { formatAUD } from "@/lib/money";
import { orderStatus, trackingUrl } from "@/lib/orderLabels";
import { site } from "@/lib/site";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Order", robots: { index: false, follow: false } };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ msg?: string }> };

const MESSAGES: Record<string, string> = {
  cancel: "Thanks, we've got your cancellation request. We'll refund you in full to your card and email you once it's done (usually within 1 business day).",
  "too-late": "This order can't be cancelled here any more. Please email us and we'll sort it out.",
};

const longDay = (ms: number) =>
  new Date(ms).toLocaleDateString("en-AU", { timeZone: "Australia/Sydney", day: "numeric", month: "long", year: "numeric" });

export default async function OrderPage({ params, searchParams }: Props) {
  const [{ id }, { msg }] = await Promise.all([params, searchParams]);
  const email = await currentEmail();
  if (!email) redirect("/account");
  const o = await getOrder(id).catch(() => null);
  // Someone else's order (or a made-up id) looks the same as a missing one.
  if (!o || !sameEmail(o.email, email)) redirect("/account");

  const status = orderStatus(o);
  const steps = [
    { label: "Paid", done: true, note: longDay(o.created) },
    { label: "Packed and posted", done: !!o.shipped, note: o.shipped ? o.shipped.on : "Within 2 business days" },
    { label: "On its way", done: !!o.shipped?.tracking, note: o.shipped?.tracking ? "Tracking below" : o.shipped ? "Sent by letter, no tracking" : "" },
  ];
  const ask = site.supportEmail
    ? `mailto:${site.supportEmail}?subject=${encodeURIComponent(`Order ${o.ref}`)}`
    : "/contact";

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <Link href="/account" className="text-sm text-muted hover:text-foreground">
          ← My orders
        </Link>
        <h1 className="text-3xl font-bold mt-1">Order {o.ref}</h1>
        <p className="text-muted">
          {longDay(o.created)} · {status.label}
        </p>
      </div>

      {msg && MESSAGES[msg] && <p className="rounded-lg bg-brand/15 px-3 py-2 text-sm">{MESSAGES[msg]}</p>}

      {status.id === "refunded" || status.id === "part-refunded" ? (
        <p className="rounded-lg border border-border px-3 py-2 text-sm">
          Refunded {formatAUD(o.refunded)} to your card. Refunds take 5 to 10 business days to show on your statement.
        </p>
      ) : status.id === "cancel-requested" ? (
        <p className="rounded-lg border border-border px-3 py-2 text-sm">You asked to cancel this order on {o.cancelRequested}. We&apos;ll refund it and email you.</p>
      ) : (
        <ol className="grid sm:grid-cols-3 gap-2">
          {steps.map((s) => (
            <li key={s.label} className={`rounded-xl border p-3 ${s.done ? "border-green-500/60" : "border-border"}`}>
              <p className="font-semibold text-sm">
                {s.done ? "✓ " : ""}
                {s.label}
              </p>
              {s.note && <p className="text-xs text-muted">{s.note}</p>}
            </li>
          ))}
        </ol>
      )}

      {o.shipped?.tracking && (
        <a
          className="inline-block rounded-full bg-brand text-brand-ink font-semibold px-5 py-2 hover:opacity-90"
          href={trackingUrl(o.shipped.tracking)}
          target="_blank"
          rel="noopener"
        >
          Track with Australia Post ({o.shipped.tracking})
        </a>
      )}

      <section className="rounded-xl border border-border p-4 space-y-2">
        <ul className="space-y-1">
          {o.items.map((l, i) => (
            <li key={i} className="flex justify-between gap-3">
              <span>{l.name}</span>
              <span className="tabular-nums">{formatAUD(l.price)}</span>
            </li>
          ))}
          <li className="flex justify-between gap-3 text-muted">
            <span>Postage</span>
            <span className="tabular-nums">{o.shippingPaid ? formatAUD(o.shippingPaid) : "Free"}</span>
          </li>
        </ul>
        <p className="flex justify-between gap-3 font-semibold border-t border-border pt-2">
          <span>Total paid (incl. GST)</span>
          <span className="tabular-nums">{formatAUD(o.total)}</span>
        </p>
      </section>

      <section className="grid sm:grid-cols-2 gap-4 text-sm">
        <div>
          <p className="font-semibold">Delivering to</p>
          <p>{o.name}</p>
          <p>{o.address.line1}</p>
          {o.address.line2 && <p>{o.address.line2}</p>}
          <p>
            {o.address.suburb} {o.address.state} {o.address.postcode}
          </p>
        </div>
        <div className="space-y-2">
          <p className="font-semibold">Need something?</p>
          <p>
            <a className="underline" href={`/order/success?session_id=${o.id}`}>
              Tax invoice
            </a>
          </p>
          <p>
            <a className="underline" href={ask}>
              Ask about this order
            </a>{" "}
            <span className="text-muted">(wrong address, a question, a problem with an item)</span>
          </p>
        </div>
      </section>

      {status.id === "packing" && (
        <details className="rounded-xl border border-border p-4">
          <summary className="cursor-pointer font-semibold">Cancel this order</summary>
          <form action={requestCancel} className="space-y-3 mt-3">
            <input type="hidden" name="id" value={o.id} />
            <p className="text-sm text-muted">
              You can cancel until we post it. We&apos;ll refund the full amount, postage included, to your card.
            </p>
            <label className="block space-y-1">
              <span className="text-sm">Reason (optional)</span>
              <textarea name="reason" maxLength={500} rows={2} className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-base" />
            </label>
            <button className="rounded-full border border-red-400 text-red-300 px-4 py-1.5 text-sm hover:bg-red-500/10">Ask to cancel</button>
          </form>
        </details>
      )}
    </div>
  );
}
