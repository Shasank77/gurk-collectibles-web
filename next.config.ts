import type { NextConfig } from "next";
import { SECURITY_HEADERS } from "./src/lib/securityHeaders";

const nextConfig: NextConfig = {
  // Add listing sends up to 8 phone photos (resized in the browser to ~1600px JPEG first).
  // The old combined page now lives at /shipping and /returns.
  async redirects() {
    return [{ source: "/shipping-returns", destination: "/shipping", permanent: true }];
  },
  // Browser security headers on every response (see src/lib/securityHeaders.ts).
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  experimental: { serverActions: { bodySizeLimit: "12mb" } },
};

export default nextConfig;
