import type { SetEntry } from "@/lib/sets";

/**
 * Which series a set belongs to and the year it came out, for the /sets page. Matched on the set name as the Sheet
 * writes it (first rule that matches wins). A year is only given where it's known; an unknown set still lands in
 * its series by its prefix, or in "Other sets".
 */
type Rule = [RegExp, Series, number?];

export const SERIES = ["Mega Evolution", "Scarlet & Violet", "Sword & Shield", "Sun & Moon", "XY", "Classic (1999 to 2003)", "Other sets"] as const;
export type Series = (typeof SERIES)[number];

const RULES: Rule[] = [
  // Mega Evolution, 2025 onward.
  [/^30th celebration/i, "Mega Evolution", 2026],
  [/^ascended heroes/i, "Mega Evolution", 2026],
  [/^phantasmal flames/i, "Mega Evolution", 2025],
  [/^mega evolution/i, "Mega Evolution", 2025],
  [/^(perfect order|chaos rising|pitch black)/i, "Mega Evolution"],
  // Scarlet & Violet, 2023 to 2025.
  [/^(black bolt|white flare)/i, "Scarlet & Violet", 2025],
  [/^destined rivals/i, "Scarlet & Violet", 2025],
  [/^journey together/i, "Scarlet & Violet", 2025],
  [/^prismatic evolutions/i, "Scarlet & Violet", 2025],
  [/^surging sparks/i, "Scarlet & Violet", 2024],
  [/^stellar crown/i, "Scarlet & Violet", 2024],
  [/^shrouded fable/i, "Scarlet & Violet", 2024],
  [/^twilight masquerade/i, "Scarlet & Violet", 2024],
  [/^temporal forces/i, "Scarlet & Violet", 2024],
  [/^paldean fates/i, "Scarlet & Violet", 2024],
  [/^paradox rift/i, "Scarlet & Violet", 2023],
  [/^(sv: )?151$/i, "Scarlet & Violet", 2023],
  [/^obsidian flames/i, "Scarlet & Violet", 2023],
  [/^paldea evolved/i, "Scarlet & Violet", 2023],
  [/^scarlet & violet (base set)?$/i, "Scarlet & Violet", 2023],
  [/^(scarlet & violet|sv)\b/i, "Scarlet & Violet"],
  [/^terastal charizard/i, "Scarlet & Violet"],
  // Sword & Shield, 2020 to 2023.
  [/^crown zenith/i, "Sword & Shield", 2023],
  [/^silver tempest/i, "Sword & Shield", 2022],
  [/^lost origin/i, "Sword & Shield", 2022],
  [/^pok[eé]mon go$/i, "Sword & Shield", 2022],
  [/^astral radiance/i, "Sword & Shield", 2022],
  [/^brilliant stars/i, "Sword & Shield", 2022],
  [/^celebrations/i, "Sword & Shield", 2021],
  [/^evolving skies/i, "Sword & Shield", 2021],
  [/^chilling reign/i, "Sword & Shield", 2021],
  [/^battle styles/i, "Sword & Shield", 2021],
  [/^shining fates/i, "Sword & Shield", 2021],
  [/^vivid voltage/i, "Sword & Shield", 2020],
  [/^champion'?s path/i, "Sword & Shield", 2020],
  [/^darkness ablaze/i, "Sword & Shield", 2020],
  [/^rebel clash/i, "Sword & Shield", 2020],
  [/^sword & shield/i, "Sword & Shield", 2020],
  // Sun & Moon, 2017 to 2019.
  [/^(sun & moon|sm\b)/i, "Sun & Moon"],
  // XY, 2014 to 2016.
  [/^evolutions$/i, "XY", 2016],
  [/^steam siege/i, "XY", 2016],
  [/^fates collide/i, "XY", 2016],
  [/^breakpoint/i, "XY", 2016],
  [/^breakthrough/i, "XY", 2015],
  [/^ancient origins/i, "XY", 2015],
  [/^break starter/i, "XY"],
  [/^xy\b/i, "XY"],
  // The original Wizards of the Coast era.
  [/^gym (heroes|challenge)/i, "Classic (1999 to 2003)", 2000],
  [/^team rocket$/i, "Classic (1999 to 2003)", 2000],
  [/^base set 2$/i, "Classic (1999 to 2003)", 2000],
  [/^jungle$/i, "Classic (1999 to 2003)", 1999],
  [/^fossil$/i, "Classic (1999 to 2003)", 1999],
  [/^base (set|expansion pack)$/i, "Classic (1999 to 2003)", 1999],
];

export function seriesOf(set: string): { series: Series; year?: number } {
  const name = set.trim();
  for (const [re, series, year] of RULES) if (re.test(name)) return year ? { series, year } : { series };
  return { series: "Other sets" };
}

export type SeriesGroup = { name: string; sets: (SetEntry & { year?: number })[] };

/**
 * Sets grouped for the /sets page: newest series first, Japanese-only sets in their own group last before "Other
 * sets". Inside a group, newest year first (sets with no known year after), then most items.
 */
export function setsBySeries(entries: SetEntry[]): SeriesGroup[] {
  const groups = new Map<string, SeriesGroup["sets"]>();
  for (const e of entries) {
    const { series, year } = seriesOf(e.set);
    const name = e.japanese ? "Japanese sets" : series;
    const list = groups.get(name) ?? [];
    list.push({ ...e, ...(year ? { year } : {}) });
    groups.set(name, list);
  }
  const order = [...SERIES.slice(0, -1), "Japanese sets", "Other sets"];
  return order
    .filter((n) => groups.has(n))
    .map((name) => ({
      name,
      sets: groups.get(name)!.sort((a, b) => (b.year ?? 0) - (a.year ?? 0) || b.count - a.count || a.set.localeCompare(b.set)),
    }));
}
