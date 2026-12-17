import type { Metadata } from "next";
import Link from "next/link";
import { getProducts } from "@/lib/catalogue";
import { sized } from "@/lib/images";
import { setDirectory } from "@/lib/sets";
import { setsBySeries } from "@/lib/setSeries";

export const metadata: Metadata = {
  title: "Shop Pokémon cards by set",
  description: "Every Pokémon set we have in stock, English and Japanese, from 151 and Surging Sparks to vintage Team Rocket. Shipped from Grafton NSW.",
  alternates: { canonical: "/sets" },
};

export const dynamic = "force-dynamic";

const anchor = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export default async function Sets() {
  const sets = setDirectory(await getProducts());
  const groups = setsBySeries(sets);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Shop by set</h1>
        <p className="text-muted mt-1">{sets.length} Pokémon sets in stock, English and Japanese, newest series first.</p>
      </div>
      {groups.length > 1 && (
        <nav aria-label="Series" className="flex flex-wrap gap-2 text-sm">
          {groups.map((g) => (
            <a key={g.name} href={`#${anchor(g.name)}`} className="rounded-full border border-border px-3 py-1 hover:border-brand">
              {g.name}
            </a>
          ))}
        </nav>
      )}
      {groups.map((g) => (
        <section key={g.name} id={anchor(g.name)} className="space-y-3 scroll-mt-24">
          <h2 className="text-xl font-semibold">{g.name}</h2>
          <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {g.sets.map((s) => (
              <li key={s.slug}>
                <Link prefetch={false} href={`/sets/${s.slug}`} className="glass holo-hover rounded-2xl p-3 flex items-center gap-3 h-full">
                  {s.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={sized(s.image, 200)} alt="" width={36} height={48} loading="lazy" className="w-9 h-12 object-contain rounded shrink-0" />
                  ) : (
                    <span className="w-9 h-12 rounded card-stage shrink-0" />
                  )}
                  <span className="min-w-0">
                    <span className="block font-medium leading-snug line-clamp-2">{s.set}</span>
                    <span className="block text-xs text-muted">
                      {s.year && `${s.year} · `}
                      {s.count} {s.count === 1 ? "item" : "items"}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
