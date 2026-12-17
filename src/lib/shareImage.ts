import type { Metadata } from "next";
import { altOf, type Product } from "@/lib/catalogue";
import { sized } from "@/lib/images";
import { site } from "@/lib/site";

/**
 * Share preview (Facebook, Messenger, iMessage, X) for a page that lists products: the photo of the
 * priciest item that has one, so a shared set or category link shows a real card instead of the
 * brand card. Falls back to the brand card when nothing has a photo yet.
 */
export function listingShare(products: Product[], title: string, description: string, path: string): Pick<Metadata, "openGraph" | "twitter"> {
  const top = [...products].filter((p) => p.images.length).sort((a, b) => (b.price ?? 0) - (a.price ?? 0))[0];
  const image = top ? { url: sized(top.images[0], 1200, true), alt: altOf(top, "front") } : { url: "/og.jpg", width: 1200, height: 630 };
  return {
    openGraph: { siteName: site.name, locale: "en_AU", type: "website", title, description, url: path, images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}
