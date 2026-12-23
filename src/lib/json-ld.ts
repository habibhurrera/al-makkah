/**
 * Serialises structured data for a <script type="application/ld+json"> block.
 *
 * JSON.stringify alone is not safe here. It leaves "</script>" intact, so a
 * listing description containing that text closes the block early and whatever
 * follows is parsed as HTML - and listing descriptions can start life in the
 * public sell form. Escaping the three HTML-significant characters keeps the
 * JSON identical to a parser and inert to a browser.
 */
export function serialiseJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}
