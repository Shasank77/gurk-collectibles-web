/** Web app manifest for the admin, so "Install" or "Add to Home Screen" opens /admin. It sits outside /admin because browsers fetch manifests without the admin password; it holds nothing private. */
export const dynamic = "force-static";

export function GET() {
  return Response.json(
    {
      name: "Gurk Collectibles admin",
      short_name: "Gurk admin",
      start_url: "/admin",
      scope: "/admin",
      display: "standalone",
      background_color: "#0a0a12",
      theme_color: "#0a0a12",
      icons: [
        { src: "/admin-icon.png", sizes: "512x512", type: "image/png", purpose: "any" },
        { src: "/admin-icon.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      ],
    },
    { headers: { "content-type": "application/manifest+json" } },
  );
}
