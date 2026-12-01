import { SHORT_DESCRIPTION_COLLAPSE_AT } from "../config/site";

// Layout decision only, never sanitising.
export function plainTextLength(html: string): number {
  const text = html
    .replace(/<[^>]*>/g, "")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return Array.from(text).length;
}

export function needsShowMore(html: string): boolean {
  return plainTextLength(html) > SHORT_DESCRIPTION_COLLAPSE_AT;
}
