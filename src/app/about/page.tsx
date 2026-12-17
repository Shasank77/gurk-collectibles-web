import type { Metadata } from "next";
import { Prose } from "@/components/Prose";
import { site } from "@/lib/site";
import { AbnLink } from "@/components/AbnLink";

export const metadata: Metadata = { title: "About", alternates: { canonical: "/about" } };

export default function About() {
  return (
    <Prose>
      <h1>About Gurk Collectibles</h1>
      <p>
        Gurk Collectibles is run by Shasank Ghimire from Grafton, in the Clarence Valley of northern NSW. It started as a
        personal collection and grew into an eBay store with {site.ebayFeedback} across more than {site.ebayOrders} orders.
      </p>
      <p>
        We sell Pokémon singles, graded cards and sealed product, and buy collections from collectors who are moving on.
        Every item is checked in hand, priced from recent sales, and packed like it&apos;s going into our own binder.
      </p>
      <p>
        Gurk Collectibles is a registered Australian business
        {site.abn && (
          <>
            {" ("}
            <AbnLink abn={site.abn} />)
          </>
        )}
        . All prices are in Australian dollars and include GST. See <a href="/payments">how paying works</a>.
      </p>
    </Prose>
  );
}
