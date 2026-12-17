import type { Metadata } from "next";
import Link from "next/link";
import { getProducts } from "@/lib/catalogue";
import { sized } from "@/lib/images";
import { pokemonDirectory } from "@/lib/pokemon";

export const metadata: Metadata = {
  title: "Shop Pokémon cards by Pokémon",
  description: "Charizard, Pikachu, Umbreon, Eevee and more: every Pokémon we have cards and sealed product for, in stock in Australia and shipped from Grafton NSW.",
  alternates: { canonical: "/pokemon" },
};

export const dynamic = "force-dynamic";

export default async function PokemonIndex() {
  const list = pokemonDirectory(await getProducts());
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Shop by Pokémon</h1>
        <p className="text-muted mt-1">
          Cards and sealed product for {list.length} favourite Pokémon, in stock now.{" "}
          <Link prefetch={false} href="/sets" className="text-brand underline underline-offset-2">Shop by set →</Link>
        </p>
      </div>
      <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {list.map((e) => (
          <li key={e.slug}>
            <Link prefetch={false} href={`/pokemon/${e.slug}`} className="glass holo-hover rounded-2xl p-3 flex items-center gap-3 h-full">
              {e.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={sized(e.image, 200)} alt="" width={36} height={48} loading="lazy" className="w-9 h-12 object-contain rounded shrink-0" />
              ) : (
                <span className="w-9 h-12 rounded card-stage shrink-0" />
              )}
              <span className="min-w-0">
                <span className="block font-medium leading-snug">{e.name}</span>
                <span className="block text-xs text-muted">
                  {e.count} {e.count === 1 ? "item" : "items"}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
