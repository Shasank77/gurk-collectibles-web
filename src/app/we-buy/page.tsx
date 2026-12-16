import type { Metadata } from "next";
import { Prose } from "@/components/Prose";
import { SellForm } from "./SellForm";

export const metadata: Metadata = {
  title: "Sell your Pokémon cards",
  description:
    "Selling Pokémon cards, slabs or sealed product in Australia? Send Gurk Collectibles in Grafton NSW a list or photos and we'll tell you if we're interested. No obligation.",
  alternates: { canonical: "/we-buy" },
};

/**
 * Enquiries only: the owner isn't buying stock right now (Dec 2026), so this page invites offers without promising to
 * buy, a turnaround time or a payment time.
 */
export default function WeBuy() {
  return (
    <div className="space-y-8">
      <Prose>
        <h1>Selling Pokémon cards? Tell us what you have.</h1>
        <p>
          We&apos;re a small Australian Pokémon shop in Grafton, NSW, and we&apos;re always happy to look at cards people want to sell:
          singles, graded slabs and sealed product, English or Japanese.
        </p>
        <h2>How it works</h2>
        <ol>
          <li>Tell us what you have below. A rough list is fine, and photos help.</li>
          <li>We take a look. If it&apos;s something we&apos;re after, we&apos;ll come back with an offer based on recent sold prices.</li>
          <li>If you&apos;re happy with it, we&apos;ll agree how to get the cards to us and how you&apos;re paid.</li>
        </ol>
        <p>
          We can&apos;t take everything, and we&apos;ll only make an offer when it&apos;s a good fit for the shop. There&apos;s no obligation on your
          side either: you&apos;re free to say no to any offer.
        </p>
      </Prose>
      <SellForm />
    </div>
  );
}
