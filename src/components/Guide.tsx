import Link from "next/link";
import { Prose } from "@/components/Prose";
import { GuideByline, GuideProducts, guideAuthor } from "@/components/GuideExtras";
import { guideBy, guides, type GuideSlug } from "@/lib/guides";
import { site } from "@/lib/site";

/** Layout for one guide: breadcrumb, the article, Article markup, then links to the other guides and the shop. */
export function Guide({ slug, children }: { slug: GuideSlug; children: React.ReactNode }) {
  const g = guideBy(slug);
  const others = guides.filter((x) => x.slug !== slug);
  const article = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: g.title,
    description: g.summary,
    datePublished: g.published,
    dateModified: g.updated,
    url: `${site.url}/guides/${slug}`,
    author: { "@type": "Person", name: guideAuthor.name, url: `${site.url}${guideAuthor.url}` },
    publisher: { "@type": "Organization", name: site.name, url: site.url },
  };
  return (
    <div className="space-y-10">
      <p className="text-sm text-muted">
        <Link prefetch={false} href="/guides" className="hover:text-brand">Guides</Link> › {g.title}
      </p>
      <Prose>
        <h1>{g.title}</h1>
        <GuideByline slug={slug} />
        {children}
      </Prose>
      <GuideProducts slug={slug} />
      <section className="space-y-3 max-w-2xl">
        <h2 className="text-xl font-semibold">More guides</h2>
        <ul className="space-y-2">
          {others.map((o) => (
            <li key={o.slug}>
              <Link prefetch={false} href={`/guides/${o.slug}`} className="block rounded-xl glass p-4 hover:border-brand">
                <span className="block font-medium">{o.title}</span>
                <span className="block text-sm text-muted">{o.summary}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(article).replace(/</g, "\\u003c") }} />
    </div>
  );
}

export function guideMetadata(slug: GuideSlug) {
  const g = guideBy(slug);
  return { title: g.title, description: g.summary, alternates: { canonical: `/guides/${slug}` } };
}
