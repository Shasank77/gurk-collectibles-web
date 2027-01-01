import type { Metadata } from "next";
import { PolicyPage, SupportEmail } from "@/components/PolicyPage";

export const metadata: Metadata = {
  title: "Refund & Returns Policy",
  description: "Your Australian Consumer Law rights, our authenticity and description guarantee, and how to report a damaged or incorrect item.",
  alternates: { canonical: "/returns" },
};

export default function Returns() {
  return (
    <PolicyPage title="Refund & Returns Policy">
      <h2>Your Rights Under Australian Consumer Law (ACL)</h2>
      <p>
        Our goods come with guarantees that cannot be excluded under the Australian Consumer Law. You are entitled to a replacement or
        refund for a major failure and compensation for any other reasonably foreseeable loss or damage. You are also entitled to have
        the goods repaired or replaced if the goods fail to be of acceptable quality and the failure does not amount to a major
        failure.
      </p>

      <h2>Authenticity &amp; Description Guarantee</h2>
      <p>
        Every individual card, graded slab, and coin is guaranteed 100% authentic and matches the condition description provided on
        our website. Where a listing is marked &ldquo;Stock image&rdquo;, the picture is the official product image, not a photo of
        that exact copy; ask us for real photos before you buy.
      </p>

      <h2>No Change-of-Mind Returns</h2>
      <p>
        Due to the collectible nature of trading cards, sealed TCG products, and numismatics (including risks of pack weighing,
        resealing, or card swapping), we do not accept returns, exchanges, or refunds for change of mind, incorrect selection, or market
        price fluctuations once an order has been dispatched. This includes:
      </p>
      <ul>
        <li>Sealed booster boxes, Elite Trainer Boxes (ETBs), collection boxes, and packs</li>
        <li>Individual raw cards and graded slabs (PSA, CGC, PCGS, NGC, TAG)</li>
        <li>Curated card bundles and starter lots</li>
        <li>Collector coins and proof sets</li>
      </ul>

      <h2>Damaged, Faulty, or Incorrect Items</h2>
      <p>If your order arrives damaged in transit, incomplete, or materially different from the listing description:</p>
      <ol>
        <li>Please contact us at <SupportEmail /> within 48 hours of delivery, so we can sort it out quickly.</li>
        <li>Include your order number and clear photos of the outer packaging, shipping label, and the item inside.</li>
        <li>
          Once verified, we will provide a pre-paid return label (if return is required) and issue a full refund or replacement in
          accordance with Australian Consumer Law.
        </li>
      </ol>
    </PolicyPage>
  );
}
