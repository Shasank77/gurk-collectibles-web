import Link from "next/link";
import { Guide, guideMetadata } from "@/components/Guide";
import { freeShippingOver } from "@/lib/checkout";

const slug = "how-we-pack-and-ship-pokemon-cards";
export const metadata = guideMetadata(slug);
export const dynamic = "force-dynamic";

export default function Page() {
  const freeOver = freeShippingOver();
  return (
    <Guide slug={slug}>
      <p>
        A card that arrives bent is a card that&apos;s lost its value, so packing is the part of the job we take most seriously. Here&apos;s
        exactly what happens to an order from our shop in Grafton, NSW.
      </p>
      <h2>When it leaves</h2>
      <p>
        Orders are dispatched within 2 business days with Australia Post. Tracked orders get their tracking number by email once the
        parcel is lodged. We photograph every parcel before it goes out, so there&apos;s a record of what was packed.
      </p>
      <h2>Single cards under $20</h2>
      <p>
        Each card goes into a fresh penny sleeve, then a rigid top loader, then a team bag, inside a reinforced mailer. These go by
        Australia Post letter, which is untracked: it keeps postage low on cheaper cards.
      </p>
      <h2>Orders from $20 to $100, and all sealed product</h2>
      <p>
        Sent as an Australia Post tracked parcel. Cards get the same sleeve and top loader protection; booster boxes, Elite Trainer
        Boxes and other sealed product are packed so the box can&apos;t move around and arrives with its seal intact.
      </p>
      <h2>Orders over $100</h2>
      <p>
        Tracked parcel with signature on delivery and Australia Post Extra Cover (transit insurance), at no extra cost on top of the
        normal postage. Graded slabs travel padded so the case isn&apos;t scratched or cracked.
      </p>
      {freeOver > 0 && (
        <>
          <h2>Free postage over ${freeOver}</h2>
          <p>Orders over ${freeOver} ship free, with the same tracking and protection as above.</p>
        </>
      )}
      <h2>If something goes wrong</h2>
      <p>
        If a parcel arrives damaged or something isn&apos;t right, get in touch with photos and we&apos;ll sort it out under Australian
        Consumer Law. The details are in our <Link href="/shipping">shipping policy</Link> and <Link href="/returns">returns policy</Link>.
      </p>
      <p>
        Ready to shop? Browse <Link href="/shop/singles">singles</Link>, <Link href="/shop/graded">graded slabs</Link> or{" "}
        <Link href="/shop/sealed">sealed product</Link>.
      </p>
    </Guide>
  );
}
