import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Add listing sends up to 8 phone photos (resized in the browser to ~1600px JPEG first).
  experimental: { serverActions: { bodySizeLimit: "12mb" } },
};

export default nextConfig;
