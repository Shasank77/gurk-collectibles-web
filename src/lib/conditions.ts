/**
 * Raw TCG card conditions (owner's choice, 5 Dec 2026): three grades. A finish can follow after
 * " • " (e.g. "Mint • Holofoil"). Graded slabs keep their grade (PSA 10, CGC 9.5), sealed stays "Sealed".
 */
export const CARD_CONDITIONS = ["Mint", "Lightly Played", "Heavily Played"] as const;
export type CardCondition = (typeof CARD_CONDITIONS)[number];

export const condSlug = (c: CardCondition) => c.toLowerCase().replace(/\s+/g, "-");
export const fromSlug = (s: string | undefined): CardCondition | null => CARD_CONDITIONS.find((c) => condSlug(c) === s) ?? null;

const GRADED = /\b(PSA|CGC|BGS|Beckett|TAG|ACE|SGC)\b/i;

/** Which of the three a raw card falls in; older wording maps across. Null for graded, sealed or unknown. */
export function conditionGroup(condition: string): CardCondition | null {
  if (GRADED.test(condition)) return null;
  const c = condition.split("•")[0].trim().toLowerCase();
  if (/^(mint|near mint|nm|raw nm|gem mint|m)$/.test(c)) return "Mint";
  if (/^(lightly played|lp|excellent|ex|good|light play)$/.test(c)) return "Lightly Played";
  if (/^(heavily played|hp|moderately played|mp|played|damaged|dmg|poor)$/.test(c)) return "Heavily Played";
  return null;
}

/** Splits "Mint • Holofoil" into grade and finish for the admin form. */
export function splitCondition(condition: string): { grade: string; finish: string } {
  const [grade, ...rest] = condition.split("•").map((s) => s.trim());
  return { grade: conditionGroup(condition) ?? grade ?? "", finish: rest.join(" • ") };
}

/** Joins the admin form's grade and finish back into the Sheet value. */
export function joinCondition(grade: string, finish: string): string {
  return [grade.trim(), finish.trim()].filter(Boolean).join(" • ");
}

export const GRADERS = ["PSA", "CGC", "BGS", "TAG", "ACE", "SGC"] as const;
export const GRADES = ["10", "9.5", "9", "8.5", "8", "7.5", "7", "6.5", "6", "5.5", "5", "4.5", "4", "3.5", "3", "2.5", "2", "1.5", "1"];

/** "CGC 9.5" -> { company: "CGC", grade: "9.5" }; null when it isn't a slab. */
export function parseGraded(condition: string): { company: string; grade: string } | null {
  const m = condition.match(/\b(PSA|CGC|BGS|Beckett|TAG|ACE|SGC)\b\s*(?:Gem Mint\s*|Pristine\s*|Mint\s*)?(\d+(?:\.5)?)?/i);
  if (!m) return null;
  const company = m[1].toLowerCase() === "beckett" ? "BGS" : m[1].toUpperCase();
  return { company, grade: m[2] ?? "" };
}

/** Official cert lookup pages, where anyone can type the number on a slab's label to see that it is genuine. */
const CERT_LOOKUP: Record<string, string> = {
  PSA: "https://www.psacard.com/cert",
  CGC: "https://www.cgccards.com/certlookup/",
  BGS: "https://www.beckett.com/grading/card-lookup",
};

/** The grading company's own cert check for a graded condition, or null (raw cards, sealed, other companies). */
export function certLookup(condition: string): { company: string; url: string } | null {
  const g = parseGraded(condition);
  const url = g && CERT_LOOKUP[g.company];
  return url ? { company: g.company, url } : null;
}

/** Section of the condition guide that explains this condition, or null (sealed, coins, unknown). */
export function conditionAnchor(condition: string): string | null {
  if (parseGraded(condition)) return "graded";
  const g = conditionGroup(condition);
  return g ? condSlug(g) : null;
}
