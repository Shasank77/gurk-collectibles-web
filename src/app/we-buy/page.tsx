import type { Metadata } from "next";
import { Prose } from "@/components/Prose";
import { SellForm } from "./SellForm";

export const metadata: Metadata = { title: "We buy Pokémon collections", alternates: { canonical: "/we-buy" } };

export default function WeBuy() {
  return (
    <div className="space-y-8">
      <Prose>
        <h1>Selling your Pokémon collection? Get a fair offer.</h1>
        <p>We buy Pokémon collections of all sizes: binders, bulk, graded cards and sealed product, English and Japanese.</p>
        <h2>How it works</h2>
        <ol>
          <li>Tell us what you have below. A rough list is fine.</li>
          <li>We reply with an offer, usually within 2 days.</li>
          <li>Accept, then post it to us (we can cover tracked postage on bigger collections) or meet locally in the Clarence Valley.</li>
          <li>Paid by bank transfer the day it arrives and checks out.</li>
        </ol>
        <p>We pay based on recent sold prices and check every card. No obligation, no pressure.</p>
      </Prose>
      <SellForm />
    </div>
  );
}
