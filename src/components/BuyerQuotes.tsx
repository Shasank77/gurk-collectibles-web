import { buyerQuotes } from "@/lib/buyerQuotes";
import { site } from "@/lib/site";

export function BuyerQuotes() {
  return (
    <section className="space-y-4" aria-labelledby="buyer-quotes">
      <h2 id="buyer-quotes" className="text-2xl sm:text-3xl font-bold tracking-tight">
        What eBay buyers say
      </h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {buyerQuotes.map((q) => (
          <figure key={q} className="rounded-2xl glass p-4 flex flex-col gap-2">
            <blockquote className="text-sm leading-relaxed">“{q}”</blockquote>
            <figcaption className="text-xs text-muted mt-auto">eBay buyer</figcaption>
          </figure>
        ))}
      </div>
      <p className="text-sm text-muted">
        {site.ebayFeedback} on eBay.{" "}
        <a href={`${site.ebayUrl}?_tab=feedback`} target="_blank" rel="noopener" className="text-brand hover:underline">
          Read all our eBay feedback
        </a>
      </p>
    </section>
  );
}
