import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

/** Web app manifest, so "Add to Home Screen" on a phone shows the Gurk icon and opens the shop full screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: site.name,
    short_name: "Gurk",
    description: site.tagline,
    start_url: "/",
    display: "standalone",
    background_color: "#0a0a12",
    theme_color: "#0a0a12",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
