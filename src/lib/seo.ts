import type { Product } from "@/lib/catalogue";
import { formatAUD } from "@/lib/money";

const GRADED = /\b(PSA|CGC|BGS|Beckett|TAG|ACE)\b/i;

/**
 * Search-result title and description for a product page. The title carries what buyers type into Google:
 * the grade for slabs ("PSA 10") and "Japanese" for Japanese cards. The description says the price includes
 * GST, whether the photos are of the exact item, and the free-postage line.
 */
export function productMeta(p: Product, freeOver: number): { title: string; description: string } {
  const title = [p.name, p.number, p.language === "Japanese" ? "Japanese" : null, GRADED.test(p.condition) ? p.condition : null, p.set]
    .filter(Boolean)
    .join(" ");
  const what = [p.name, p.number, p.set && `(${p.set})`].filter(Boolean).join(" ");
  const sealed = /sealed/i.test(p.type);
  const description = [
    p.price === null ? `${what}, ${p.condition}.` : `Buy ${what}, ${sealed ? "factory sealed" : p.condition}, for ${formatAUD(p.price)} incl. GST.`,
    p.images.length && !p.stockImage ? "Photos are of the exact item you'll receive." : null,
    "Ships from Grafton NSW within 2 business days" + (freeOver > 0 ? `, free postage over $${freeOver}.` : "."),
  ]
    .filter(Boolean)
    .join(" ");
  return { title, description };
}
