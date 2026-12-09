import type { Metadata } from "next";
import Link from "next/link";
import { sendSignInLink, signOut } from "./actions";
import { currentEmail } from "@/lib/accountSession";
import { listOrders } from "@/lib/adminOrders";
import { formatAUD } from "@/lib/money";
import { orderStatus, trackingUrl, type Order } from "@/lib/orderLabels";
import { site } from "@/lib/site";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "My account", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ sent?: string; err?: string }> };

const ERRORS: Record<string, string> = {
  email: "That email address doesn't look right. Please check it and try again.",
  expired: "That sign-in link has expired or was already replaced. Enter your email for a new one.",
  send: "We couldn't send the email just now. Please try again in a minute.",
  setup: "Accounts aren't switched on yet. Your Stripe receipt email has your order details.",
};

const day = (ms: number) => new Date(ms).toLocaleDateString("en-AU", { timeZone: "Australia/Sydney", day: "numeric", month: "short", year: "numeric" });
const input = "w-full rounded-full border border-border bg-surface px-4 py-2 text-base";
const btn = "rounded-full bg-brand text-brand-ink font-semibold px-5 py-2 hover:opacity-90";

function SignIn({ sent, err }: { sent: boolean; err?: string }) {
  return (
    <div className="max-w-md space-y-5">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold">My account</h1>
        <p className="text-muted">
          See your orders, track parcels and ask for changes. No password: enter the email you use at checkout and we&apos;ll send you a
          sign-in link.
        </p>
      </div>
      {err && ERRORS[err] && <p className="rounded-lg bg-red-500/15 text-red-300 px-3 py-2 text-sm">{ERRORS[err]}</p>}
      {sent ? (
        <div className="rounded-xl border border-border p-4 space-y-2">
          <p className="font-semibold">Check your email</p>
          <p className="text-sm text-muted">
            We&apos;ve sent a sign-in link. It works for 20 minutes. Not there in a few minutes? Check spam or promotions, or{" "}
            <Link href="/account" className="underline">
              try again
            </Link>
            .
          </p>
        </div>
      ) : (
        <form action={sendSignInLink} className="space-y-3">
          <label className="block space-y-1">
            <span className="text-sm">Email</span>
            <input className={input} type="email" name="email" required autoComplete="email" placeholder="you@example.com" />
          </label>
          <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
          <button className={btn}>Email me a sign-in link</button>
        </form>
      )}
      <p className="text-sm text-muted">You don&apos;t need an account to buy. Checkout works as a guest.</p>
    </div>
  );
}

function OrderRow({ o }: { o: Order }) {
  const status = orderStatus(o);
  return (
    <li className="rounded-xl border border-border p-4 space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Link href={`/account/orders/${o.id}`} className="font-semibold hover:underline">
          {o.ref}
        </Link>
        <span className="text-sm text-muted">
          {day(o.created)} · {formatAUD(o.total)}
        </span>
      </div>
      <p className="text-sm truncate">{o.items.map((l) => l.name).join(", ")}</p>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className={status.id === "packing" ? "text-brand" : status.id === "shipped" ? "text-green-400" : "text-muted"}>{status.label}</span>
        <span className="flex gap-4">
          {o.shipped?.tracking && (
            <a className="underline" href={trackingUrl(o.shipped.tracking)} target="_blank" rel="noopener">
              Track parcel
            </a>
          )}
          <Link className="underline" href={`/account/orders/${o.id}`}>
            Details
          </Link>
        </span>
      </div>
    </li>
  );
}

export default async function Account({ searchParams }: Props) {
  const { sent, err } = await searchParams;
  const email = await currentEmail();
  if (!email) return <SignIn sent={sent === "1"} err={err} />;

  let orders: Order[] = [];
  let failed = false;
  try {
    orders = await listOrders(50, email);
  } catch (e) {
    console.error("[account] orders", e);
    failed = true;
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">My account</h1>
          <p className="text-muted text-sm">Signed in as {email}</p>
        </div>
        <form action={signOut}>
          <button className="rounded-full border border-border px-4 py-1.5 text-sm hover:border-brand">Sign out</button>
        </form>
      </div>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Your orders</h2>
        {failed ? (
          <p className="text-muted">We couldn&apos;t load your orders just now. Please refresh in a minute.</p>
        ) : orders.length ? (
          <ul className="space-y-3">
            {orders.map((o) => (
              <OrderRow key={o.id} o={o} />
            ))}
          </ul>
        ) : (
          <p className="text-muted">
            No website orders for {email} yet. Orders show here when you check out with this email.{" "}
            <Link href="/shop" className="underline">
              Browse the shop
            </Link>
            .
          </p>
        )}
        <p className="text-sm text-muted">
          Bought from our eBay store? Those orders are in your eBay account.
          {site.supportEmail && (
            <>
              {" "}
              Questions: <a className="underline" href={`mailto:${site.supportEmail}`}>{site.supportEmail}</a>.
            </>
          )}
        </p>
      </section>
    </div>
  );
}
