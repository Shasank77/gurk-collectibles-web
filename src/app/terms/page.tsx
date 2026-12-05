import type { Metadata } from "next";
import { PolicyPage, policyDetails } from "@/components/PolicyPage";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Terms of Service for orders placed on gurkcollectibles.com.au, an Australian Pokémon and collectibles retailer.",
  alternates: { canonical: "/terms" },
};

export default function Terms() {
  const { abn } = policyDetails();
  return (
    <PolicyPage title="Terms of Service">
      <h2>Business Details</h2>
      <p>
        This website (gurkcollectibles.com.au) is operated by Shasank Ghimire trading as Gurk Collectibles (ABN: {abn}), based in
        Grafton, NSW, Australia. By placing an order on our website, you agree to these Terms of Service.
      </p>

      <h2>Pricing &amp; GST</h2>
      <p>
        All prices displayed on gurkcollectibles.com.au are in Australian Dollars (AUD) and are inclusive of GST (where applicable).
        Shipping charges are calculated and displayed clearly at checkout prior to payment.
      </p>

      <h2>Product Availability &amp; Multi-Channel Inventory</h2>
      <p>
        Many of our items are one-of-a-kind singles, graded slabs, or limited-quantity sealed products listed across multiple platforms.
        In the rare event that an item sells simultaneously on another channel before website stock updates, we will notify you
        immediately and issue a 100% refund within 1 business day.
      </p>

      <h2>Curated Card Bundles</h2>
      <p>
        Where a product is sold as a curated card bundle or starter lot, the exact guaranteed minimum card counts and rarities stated in
        the product description will always be met. Specific card artwork within random/bulk assortments will vary.
      </p>

      <h2>Intellectual Property</h2>
      <p>
        Pokémon, Pokémon TCG, and related character names and trademarks are the property of Nintendo, Creatures Inc., and GAME FREAK
        inc. Gurk Collectibles is an independent Australian collectibles retailer and is not affiliated with or endorsed by The Pokémon
        Company International.
      </p>

      <h2>Governing Law</h2>
      <p>These Terms of Service are governed by and construed in accordance with the laws of New South Wales, Australia.</p>
    </PolicyPage>
  );
}
