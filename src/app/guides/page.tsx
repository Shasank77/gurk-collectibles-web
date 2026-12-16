import type { Metadata } from "next";
import Link from "next/link";
import { guides } from "@/lib/guides";

export const metadata: Metadata = {
  title: "Pokémon collector guides",
  description: "Plain-English guides for Australian Pokémon card collectors: packing and shipping, Japanese vs English cards, and selling a collection.",
  alternates: { canonical: "/guides" },
};

export default function Guides() {
  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-3xl font-bold">Collector guides</h1>
        <p className="text-muted mt-1">Straightforward answers for Australian Pokémon card collectors.</p>
      </div>
      <ul className="space-y-3">
        {guides.map((g) => (
          <li key={g.slug}>
            <Link prefetch={false} href={`/guides/${g.slug}`} className="block rounded-2xl glass p-5 hover:border-brand">
              <span className="block text-lg font-semibold">{g.title}</span>
              <span className="block text-sm text-muted mt-1">{g.summary}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
