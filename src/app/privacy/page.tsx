import type { Metadata } from "next";
import { PolicyPage, SupportEmail, policyDetails } from "@/components/PolicyPage";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How Gurk Collectibles collects, uses and protects your personal information under the Australian Privacy Principles.",
  alternates: { canonical: "/privacy" },
};

export default function Privacy() {
  const { abn } = policyDetails();
  return (
    <PolicyPage title="Privacy Policy">
      <h2>Overview</h2>
      <p>
        Shasank Ghimire trading as Gurk Collectibles (ABN: {abn}) respects your privacy and handles personal information in accordance
        with the Australian Privacy Principles (APPs) under the Privacy Act 1988 (Cth).
      </p>

      <h2>Information We Collect</h2>
      <p>
        When you browse or place an order on gurkcollectibles.com.au, we collect only the information necessary to process and deliver
        your order:
      </p>
      <ul>
        <li>Name, email address, phone number, and Australian delivery address</li>
        <li>Order history, purchased items, and customer support correspondence</li>
      </ul>

      <h2>Visitor Statistics</h2>
      <p>
        To understand how the shop is used, the site counts page views, saved (♡) items, add-to-cart and checkout starts. We do not use
        cookies or third-party trackers for this, and we do not store your IP address: each visitor is counted with a one-way code that
        changes every day, so visits can&apos;t be linked to you or across days. Counts are kept for about 13 months.
      </p>

      <h2>Payment Security (Stripe)</h2>
      <p>
        All online card and wallet payments are processed securely through Stripe. Gurk Collectibles never sees, collects, or stores
        your full credit card or bank account details on our servers.
      </p>

      <h2>Automated Processing &amp; Fraud Screening</h2>
      <p>
        Gurk Collectibles does not use artificial intelligence or automated decision-making programs to make decisions that
        significantly affect your legal rights or access to our store. However, our payment processor (Stripe) uses automated
        fraud-detection tools to evaluate card transactions and protect against unauthorized payments.
      </p>

      <h2>Third-Party Service Providers</h2>
      <p>We share your relevant order details strictly with trusted providers required to operate our store and fulfill your order:</p>
      <ul>
        <li>Stripe (payment processing and fraud prevention)</li>
        <li>Australia Post (parcel delivery and tracking notifications)</li>
        <li>Cloudflare &amp; Google Workspace (secure website hosting, image delivery, and internal order/inventory records)</li>
      </ul>
      <p>We never sell, rent, or trade your personal information to third parties for marketing purposes.</p>

      <h2>Access, Correction &amp; Contact</h2>
      <p>
        You may request access to, or correction of, any personal information we hold about you by emailing <SupportEmail />.
      </p>
    </PolicyPage>
  );
}
