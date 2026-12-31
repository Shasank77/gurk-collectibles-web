import { site } from "@/lib/site";
import { Icon } from "@/components/Icon";

/** "We accept" marks under the buy buttons: the ways Stripe Checkout takes payment here. */
export function PayMarks() {
  const marks = ["Visa", "Mastercard", "Amex", "Apple Pay", "Google Pay", ...(site.afterpay ? ["Afterpay"] : [])];
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted" aria-label="Payment methods accepted">
      <span className="mr-1 inline-flex items-center gap-1">
        <Icon name="lock" size={13} /> Secure checkout by Stripe:
      </span>
      {marks.map((m) => (
        <span key={m} className="rounded border border-border bg-surface px-1.5 py-0.5 font-semibold tracking-wide text-foreground/80">
          {m}
        </span>
      ))}
    </div>
  );
}
