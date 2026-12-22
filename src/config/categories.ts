const INTERNAL_CATEGORIES = new Set(["redeem", "uncategorized", "dubleday", "special-price"]);
const INTERNAL_SUFFIXES = ["-deal", "special", "sale"];

export function isInternalCategory(slug: string): boolean {
  if (INTERNAL_CATEGORIES.has(slug)) {
    return true;
  }
  return INTERNAL_SUFFIXES.some((suffix) => slug.endsWith(suffix));
}
