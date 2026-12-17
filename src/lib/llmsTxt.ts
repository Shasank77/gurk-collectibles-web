import { guides } from "@/lib/guides";

type Info = {
  name: string;
  url: string;
  tagline: string;
  location: string;
  ebayUrl: string;
  freeShippingOver: number;
  categories: { slug: string; name: string; blurb: string }[];
};

/**
 * /llms.txt: a short Markdown map of the site for AI assistants and answer engines (the llms.txt convention):
 * what the shop is, its main sections, the guides and the policies, each with a one-line note.
 */
export function llmsTxt(s: Info): string {
  const u = (path: string) => `${s.url}${path}`;
  const free = s.freeShippingOver > 0 ? ` Free shipping on orders over $${s.freeShippingOver}.` : "";
  return [
    `# ${s.name}`,
    "",
    `> ${s.tagline} An Australian Pokémon TCG shop in ${s.location}. Prices in AUD including GST, shipped Australia-wide with Australia Post within 2 business days.${free}`,
    "",
    "## Shop",
    "",
    `- [All products](${u("/shop")}): everything in stock, searchable and filterable`,
    ...s.categories.map((c) => `- [${c.name}](${u(`/shop/${c.slug}`)}): ${c.blurb}`),
    `- [Shop by set](${u("/sets")}): every set we have cards or sealed product from`,
    `- [Gift guide](${u("/gifts")}): gift ideas by budget`,
    `- [We buy cards](${u("/we-buy")}): sell a Pokémon card collection to us`,
    "",
    "## Guides",
    "",
    ...guides.map((g) => `- [${g.title}](${u(`/guides/${g.slug}`)}): ${g.summary}`),
    "",
    "## Policies",
    "",
    `- [Shipping](${u("/shipping")}): dispatch times, tracking, signature and insurance by order value`,
    `- [Returns](${u("/returns")}): change of mind and faulty items`,
    `- [Payments & safety](${u("/payments")}): how checkout works and how to avoid scams using our name`,
    `- [Privacy](${u("/privacy")})`,
    `- [Terms](${u("/terms")})`,
    "",
    "## Optional",
    "",
    `- [About](${u("/about")}): who runs the shop`,
    `- [Contact](${u("/contact")})`,
    `- [eBay store](${s.ebayUrl}): the same stock with eBay buyer protection`,
    "",
  ].join("\n");
}
