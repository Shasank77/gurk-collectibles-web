import { abnLookupUrl, formatAbn } from "@/lib/abn";

/** "ABN 12 345 678 901" linked to the government ABN Lookup page, so buyers can check it themselves. */
export function AbnLink({ abn, className }: { abn: string; className?: string }) {
  const href = abnLookupUrl(abn);
  const text = `ABN ${formatAbn(abn)}`;
  if (!href) return <>{text}</>;
  return (
    <a href={href} target="_blank" rel="noopener" className={className ?? "underline hover:text-brand"} title="Check this ABN on the Australian Business Register">
      {text}
    </a>
  );
}
