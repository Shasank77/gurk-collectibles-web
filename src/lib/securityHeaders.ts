/**
 * Browser security headers for every page and API response (next.config.ts headers()).
 *
 * - HSTS: browsers only ever use https for this domain (a year; subdomains not included).
 * - Frame control: no other site can show the shop inside a frame to trick clicks on the cart or checkout.
 * - nosniff, Referrer-Policy, Permissions-Policy: standard hardening, nothing on the site needs camera, mic or location.
 * - CSP: a small enforced policy (frames, <base>, plugins), plus a fuller policy in Report-Only mode so anything it
 *   would block is only reported to /api/csp-report (visible in the Worker's logs) and nothing breaks. Once the logs
 *   stay quiet for a week, it can be switched to enforced.
 */

export const ENFORCED_CSP = ["frame-ancestors 'none'", "base-uri 'self'", "object-src 'none'"].join("; ");

export const REPORT_ONLY_CSP = [
  "default-src 'self'",
  // Next.js writes small inline scripts for page data; Cloudflare Web Analytics loads its beacon from here.
  "script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com",
  "style-src 'self' 'unsafe-inline'",
  // Product photos come from Drive (via /img) and stock images from several card sites; admin previews use blob:.
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https://cloudflareinsights.com",
  "form-action 'self' https://checkout.stripe.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
  "report-uri /api/csp-report",
].join("; ");

export const SECURITY_HEADERS: { key: string; value: string }[] = [
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(self)" },
  { key: "Content-Security-Policy", value: ENFORCED_CSP },
  { key: "Content-Security-Policy-Report-Only", value: REPORT_ONLY_CSP },
];
