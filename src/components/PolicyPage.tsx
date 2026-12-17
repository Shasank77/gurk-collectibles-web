import { Prose } from "@/components/Prose";
import { site } from "@/lib/site";

export const POLICY_UPDATED = "December 2026";

/** ABN and support email for policy text, with visible placeholders until they're set in Cloudflare. */
export function policyDetails() {
  return {
    abn: site.abn || "[INSERT YOUR ABN]",
    email: site.supportEmail || "[INSERT SUPPORT EMAIL]",
  };
}

/** The support email as a mailto link once it's set, otherwise the placeholder text. */
export function SupportEmail() {
  const email = site.supportEmail;
  return email ? <a href={`mailto:${email}`}>{email}</a> : <>[INSERT SUPPORT EMAIL]</>;
}

export function PolicyPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Prose>
      <h1>{title}</h1>
      <p className="text-sm text-muted">Last Updated: {POLICY_UPDATED}</p>
      {children}
    </Prose>
  );
}

export const policyLinks = [
  { href: "/shipping", label: "Shipping Policy" },
  { href: "/returns", label: "Returns Policy" },
  { href: "/payments", label: "Payments & safety" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms of Service" },
];
