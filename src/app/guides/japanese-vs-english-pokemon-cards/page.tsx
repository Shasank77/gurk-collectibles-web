import Link from "next/link";
import { Guide, guideMetadata } from "@/components/Guide";

const slug = "japanese-vs-english-pokemon-cards";
export const metadata = guideMetadata(slug);

export default function Page() {
  return (
    <Guide slug={slug}>
      <p>
        Walk into any collector&apos;s binder and you&apos;ll often find both Japanese and English cards side by side. They&apos;re the same
        game and mostly the same artwork, but there are real differences worth knowing before you buy.
      </p>
      <h2>Japan gets the sets first</h2>
      <p>
        New Pokémon TCG sets come out in Japan first, usually a few months before the English version. English sets often combine
        cards from more than one Japanese set, so the set names and card numbers don&apos;t always match. For example, the Japanese
        Pokémon Card 151 set became Scarlet &amp; Violet: 151 in English.
      </p>
      <h2>Different names for the same rarities</h2>
      <ul>
        <li>Japanese <strong>AR (Art Rare)</strong> cards are the English <strong>Illustration Rares</strong>.</li>
        <li>Japanese <strong>SAR (Special Art Rare)</strong> cards are the English <strong>Special Illustration Rares</strong>.</li>
        <li>
          Some finishes exist only in one language. Japanese Pokémon Card 151 has the much-loved Master Ball pattern reverse holos, for
          example.
        </li>
      </ul>
      <h2>Look and feel</h2>
      <p>
        Many collectors prefer Japanese cards for their print quality and finish, and Japanese packs have a reputation for consistent
        cards. English cards are the ones most people grew up with and are what you&apos;ll find in Australian stores. Neither is
        &ldquo;better&rdquo;: it comes down to what you like having in your binder.
      </p>
      <h2>Grading</h2>
      <p>
        PSA and CGC grade both Japanese and English cards, and graded Japanese cards are popular with collectors. The label shows the
        card&apos;s language and set, so always check it matches the listing.
      </p>
      <h2>Buying Japanese cards in Australia</h2>
      <p>
        Buying from overseas means a long wait for post. Our <Link href="/shop/japanese">Japanese cards and sealed product</Link> are
        already here in Grafton, NSW, priced in AUD with GST included, and ship with the same packing as everything else (see{" "}
        <Link href="/guides/how-we-pack-and-ship-pokemon-cards">how we pack and ship</Link>). Every Japanese listing has a JP tag, and
        the shop search has an English / Japanese filter.
      </p>
    </Guide>
  );
}
