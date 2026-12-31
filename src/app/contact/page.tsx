import type { Metadata } from "next";
import { Prose } from "@/components/Prose";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Contact", alternates: { canonical: "/contact" } };

export default function Contact() {
  return (
    <Prose>
      <h1>Contact</h1>
      <p>Questions, offers, or want to sell a collection? We usually reply within a day.</p>
      <ul>
        <li>Instagram: <a href={`https://instagram.com/${site.instagram}`}>@{site.instagram}</a></li>
        <li>eBay: <a className="inline-block py-0.5" href={site.ebayUrl}>message us through our store</a></li>
        <li>Selling cards? Use the <a href="/we-buy">sell your cards form</a>.</li>
      </ul>
    </Prose>
  );
}
