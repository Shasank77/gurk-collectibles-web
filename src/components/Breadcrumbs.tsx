import Link from "next/link";

/** "Shop › Japanese › Gengar": every step but the last is a link back up. */
export function Breadcrumbs({ trail }: { trail: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-sm text-muted">
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
        {trail.map((t, i) => (
          <li key={i} className="flex items-center gap-1.5 min-w-0">
            {i > 0 && <span aria-hidden="true">›</span>}
            {t.href ? (
              <Link prefetch={false} href={t.href} className="hover:text-brand underline-offset-2 hover:underline">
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
    </nav>
  );
}
