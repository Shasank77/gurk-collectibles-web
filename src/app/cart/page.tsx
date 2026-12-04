import type { Metadata } from "next";
import { CartView } from "@/components/cart";
import { site } from "@/lib/site";
import { isTestMode } from "@/lib/stripe";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Cart", robots: { index: false, follow: false } };

export default function CartPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Your cart</h1>
      {site.checkoutOpen ? (
        <>
          <CartView testMode={isTestMode()} />
          <p className="text-sm text-muted">
            Pay securely through Stripe by card, Apple Pay or Google Pay{site.afterpay ? ", or in 4 interest-free payments with Afterpay" : ""}.
          </p>
        </>
      ) : (
        <p className="text-muted">
          Checkout opens soon. Until then, buy through our <a href={site.ebayUrl} className="text-brand underline">eBay store</a>.
        </p>
      )}
    </div>
  );
}
