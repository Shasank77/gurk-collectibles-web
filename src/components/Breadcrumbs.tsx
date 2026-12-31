import Link from "next/link";
import { breadcrumbList, ldJson } from "@/lib/structuredData";

/**
 * "Shop › Japanese › Gengar": every step but the last is a link back up.
 * With `pageUrl` (this page's own address) it also adds BreadcrumbList markup for Google. Product pages build
 * their own markup, so they leave it out.
 */
export function Breadcrumbs({ trail, pageUrl }: { trail: { label: string; href?: string }[]; pageUrl?: string }) {
  return (
    <nav aria-label="Breadcrumb" className="text-sm text-muted">
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
        {trail.map((t, i) => (
          <li key={i} className="flex items-center gap-1.5 min-w-0">
            {i > 0 && <span aria-hidden="true">›</span>}
            {t.href ? (
              <Link prefetch={false} href={t.href} className="inline-block py-1 hover:text-brand underline-offset-2 hover:underline">
                {t.label}
              </Link>
            ) : (
              <span aria-current="page" className="text-foreground truncate max-w-[60vw] sm:max-w-md">
                {t.label}
              </span>
            )}
          </li>
        ))}
      </ol>
      {pageUrl && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(breadcrumbList(trail, pageUrl)) }} />}
    </nav>
  );
}
