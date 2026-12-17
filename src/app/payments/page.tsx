import type { Metadata } from "next";
import { AbnLink } from "@/components/AbnLink";
import { PolicyPage, SupportEmail } from "@/components/PolicyPage";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Payments & Safety",
  description:
    "How paying at Gurk Collectibles works: Stripe checkout with card, Apple Pay and Google Pay, prices in AUD incl. GST, and how to spot scams using our name.",
  alternates: { canonical: "/payments" },
};

export default function Payments() {
  return (
    <PolicyPage title="Payments & Safety">
      <h2>How you pay</h2>
      {site.checkoutOpen ? (
        <>
          <p>
            Checkout on this site runs on <strong>Stripe</strong>, the payment company used by millions of businesses. You pay on
            Stripe&apos;s secure page, and your card details go straight to Stripe. We never see or store your full card number.
          </p>
          <ul>
            <li>Visa, Mastercard and American Express</li>
            <li>Apple Pay and Google Pay</li>
            {site.afterpay && <li>Afterpay: 4 interest-free payments</li>}
          </ul>
          <p>Larger orders may ask you to confirm with your bank (3D Secure). That check comes from your bank, not from us.</p>
        </>
      ) : (
        <p>
          For now, please buy through <a href={site.ebayUrl}>our eBay store</a>, which gives you eBay&apos;s Money Back Guarantee.
          Checkout on this site opens soon.
        </p>
      )}
      <p>All prices are in Australian dollars and include GST. Your tax invoice shows on the page straight after checkout.</p>

      <h2>Keeping you safe from scams</h2>
      <p>
        People sometimes copy a shop&apos;s name to trick buyers. <strong>We only take payment through the checkout on this site or
        through eBay.</strong>
      </p>
      <ul>
        <li>We never ask you to pay by bank transfer, PayID, gift card or crypto in a message, email or comment.</li>
        <li>Our only Instagram account is <a href={`https://instagram.com/${site.instagram}`}>@{site.instagram}</a>.</li>
      </ul>
      <p>
        If someone asks you to pay another way in our name, please don&apos;t pay. Tell us{" "}
        {site.supportEmail ? (
          <>
            at <SupportEmail />
          </>
        ) : (
          <>
            on <a href={`https://instagram.com/${site.instagram}`}>Instagram</a>
          </>
        )}{" "}
        so we can report it.
      </p>

      <h2>Who you&apos;re buying from</h2>
      <p>
        {site.name} is a registered Australian business based in {site.location}
        {site.abn ? (
          <>
            {" ("}
            <AbnLink abn={site.abn} />
            {"). You can check our registration on the Australian Business Register."}
          </>
        ) : (
          "."
        )}
      </p>
    </PolicyPage>
  );
}
