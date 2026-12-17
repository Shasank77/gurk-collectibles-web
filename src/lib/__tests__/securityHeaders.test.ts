import { describe, expect, it } from "vitest";
import { ENFORCED_CSP, REPORT_ONLY_CSP, SECURITY_HEADERS } from "../securityHeaders";
import config from "../../../next.config";

describe("security headers", () => {
  const byKey = Object.fromEntries(SECURITY_HEADERS.map((h) => [h.key, h.value]));

  it("sets HSTS, frame control and the standard hardening headers", () => {
    expect(byKey["Strict-Transport-Security"]).toMatch(/max-age=\d{6,}/);
    expect(byKey["X-Frame-Options"]).toBe("DENY");
    expect(byKey["X-Content-Type-Options"]).toBe("nosniff");
    expect(byKey["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(byKey["Permissions-Policy"]).toContain("camera=()");
  });

  it("enforces only the CSP parts that can't break pages, and reports the rest", () => {
    expect(ENFORCED_CSP).toContain("frame-ancestors 'none'");
    expect(ENFORCED_CSP).not.toContain("script-src");
    expect(REPORT_ONLY_CSP).toContain("form-action 'self' https://checkout.stripe.com");
    expect(REPORT_ONLY_CSP).toContain("report-uri /api/csp-report");
  });

  it("applies them to every path", async () => {
    const rules = await config.headers!();
    expect(rules).toEqual([{ source: "/:path*", headers: SECURITY_HEADERS }]);
  });
});
