import Link from "next/link";
import { Guide, guideMetadata } from "@/components/Guide";

const slug = "pokemon-card-conditions-explained";
export const metadata = guideMetadata(slug);

export default function Page() {
  return (
    <Guide slug={slug}>
      <p>
        Every raw (ungraded) card in our shop is listed as one of three conditions. Here&apos;s what each one means, so you know what
        you&apos;re getting before you buy. If you&apos;re unsure about a card, ask us and we&apos;ll describe it or send more photos.
      </p>
      <h2 id="mint">Mint</h2>
      <p>
        The card looks like it came straight from the pack. Clean edges and corners, no scratches you can see at a normal viewing
        distance, no creases or bends. Tiny factory marks, like slightly off-centre printing, can still happen on a mint card.
      </p>
      <h2 id="lightly-played">Lightly Played</h2>
      <p>
        Light wear from careful handling: a little whitening on the edges or corners, or a few faint surface scratches. No creases,
        bends or water damage. It still looks great in a binder.
      </p>
      <h2 id="heavily-played">Heavily Played</h2>
      <p>
        Obvious wear: clear whitening, scuffs, scratches, and possibly a crease or bend. It&apos;s a genuine card at a lower price,
        often a good way to own a card you&apos;d otherwise not pay top dollar for.
      </p>
      <h2 id="graded">Graded cards (slabs)</h2>
      <p>
        A graded card has been checked by a grading company such as PSA, CGC or BGS and sealed in a plastic case with a label. The
        number on the label is the grade, from 1 to 10, where 10 is the best. Each company has its own scale and names, so a PSA 10
        and a CGC 10 aren&apos;t exactly the same. We show the grade in the listing and on the shop thumbnails.
      </p>
      <h2>Reading the photos</h2>
      <p>
        Where a listing says &ldquo;Stock image&rdquo;, the picture is the official card image, not a photo of that exact copy: you
        get the card in the condition listed. Other listings show photos of the item itself. Either way, you&apos;re welcome to ask
        for more photos before you buy.
      </p>
      <h2>Ready to shop?</h2>
      <p>
        Filter the <Link href="/shop/singles">singles</Link> by condition, or browse <Link href="/shop/graded">graded cards</Link>.
        See <Link href="/guides/how-we-pack-and-ship-pokemon-cards">how we pack and ship</Link> for what happens after you order.
      </p>
    </Guide>
  );
}
