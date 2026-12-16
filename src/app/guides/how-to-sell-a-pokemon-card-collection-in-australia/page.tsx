import Link from "next/link";
import { Guide, guideMetadata } from "@/components/Guide";

const slug = "how-to-sell-a-pokemon-card-collection-in-australia";
export const metadata = guideMetadata(slug);

export default function Page() {
  return (
    <Guide slug={slug}>
      <p>
        Whether it&apos;s a childhood binder or a few years of opening packs, selling a collection goes better with a bit of
        preparation. Here&apos;s how to get a realistic idea of what you have and what to expect from buyers.
      </p>
      <h2>1. Look at sold prices, not asking prices</h2>
      <p>
        Anyone can list a card for any price. What a card is worth is what people have actually paid recently. On eBay, search for the
        card and turn on the &ldquo;Sold items&rdquo; filter, and compare like with like: the same set, card number, language and
        condition (or grade).
      </p>
      <h2>2. Sort the hits from the bulk</h2>
      <p>
        Most of the value in a collection is usually in a small number of cards: full arts, illustration rares, older holos and graded
        slabs. Pull those out first and sleeve them. Common and uncommon cards (bulk) are usually sold by the hundred or thousand.
      </p>
      <h2>3. Be honest about condition</h2>
      <p>
        Check the corners, edges, surface and centring of your best cards under good light. Whitening, scratches and creases make a big
        difference to price, and an honest description saves time for everyone.
      </p>
      <h2>4. Take clear photos</h2>
      <p>
        For the key cards, photograph the front and back on a plain background without glare. For bulk, a photo of the binder pages
        and a rough count is enough to start with.
      </p>
      <h2>5. Know what to expect from a buyer</h2>
      <p>
        A shop or reseller has to cover fees, postage and the time it takes to sell, so an offer for a whole collection will be below
        what each card sells for one at a time. Selling cards individually yourself can earn more, but takes much longer. Either way,
        there&apos;s no obligation to accept an offer.
      </p>
      <h2>6. Post cards safely</h2>
      <p>
        If you&apos;re sending cards, use a penny sleeve and top loader for anything valuable, pack them so they can&apos;t move, and use
        tracked postage. Our <Link href="/guides/how-we-pack-and-ship-pokemon-cards">packing guide</Link> shows how we do it.
      </p>
      <h2>Thinking of selling to us?</h2>
      <p>
        We&apos;re a small Pokémon shop in Grafton, NSW. You&apos;re welcome to <Link href="/we-buy">send us a list or photos</Link>. We
        can&apos;t take everything, but if it&apos;s a good fit for the shop we&apos;ll make you an offer, and you&apos;re free to say no.
      </p>
    </Guide>
  );
}
