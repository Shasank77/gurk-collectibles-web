import { freeShippingOver } from "@/lib/checkout";
import type { Metadata } from "next";
import { Prose } from "@/components/Prose";

export const metadata: Metadata = { title: "Shipping and returns", alternates: { canonical: "/shipping-returns" } };

export default function ShippingReturns() {
  return (
    <Prose>
      <h1>Shipping and returns</h1>
      <h2>Dispatch</h2>
      <p>Orders are dispatched within 2 business days of payment, from Grafton NSW with Australia Post. We ship within Australia only for now. Local pickup in Grafton is available by arrangement.</p>
      <table>
        <thead><tr><th>Order</th><th>How it&apos;s sent</th></tr></thead>
        <tbody>
          <tr><td>Cards under $20</td><td>Letter with penny sleeve and top loader (untracked)</td></tr>
          <tr><td>$20 to $100</td><td>Tracked parcel</td></tr>
          <tr><td>Over $100</td><td>Tracked, signature on delivery, insured</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Free shipping on orders over ${freeShippingOver()}</strong> (items total, sent as above). Below that, postage is
        calculated at checkout and paid by the buyer.
      </p>
      <h2>Returns</h2>
      <ul>
        <li>If an item arrives damaged or isn&apos;t as described, message us within 7 days with photos and we&apos;ll refund or replace it.</li>
        <li>Change-of-mind returns on singles are accepted within 14 days if the card comes back in the same condition. The buyer pays return postage.</li>
        <li>Sealed product can&apos;t be returned once opened.</li>
        <li>Graded cards must come back with the slab undamaged.</li>
      </ul>
      <p>This policy doesn&apos;t limit your rights under the Australian Consumer Law.</p>
    </Prose>
  );
}
