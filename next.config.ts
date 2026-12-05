import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Add listing sends up to 8 phone photos (resized in the browser to ~1600px JPEG first).
  // The old combined page now lives at /shipping and /returns.
  async redirects() {
    return [{ source: "/shipping-returns", destination: "/shipping", permanent: true }];
  },
  experimental: { serverActions: { bodySizeLimit: "12mb" } },
};

export default nextConfig;
