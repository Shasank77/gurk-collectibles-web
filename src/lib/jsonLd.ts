/**
 * JSON for a <script type="application/ld+json"> tag. Escapes "<" so text from the Sheet (a product name with
 * "</script>" in it, say) can't end the tag early and run as page code.
 */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
