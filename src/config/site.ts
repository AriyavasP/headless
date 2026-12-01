export const SITE_NAME = "1577shop";
export const TITLE_SUFFIX = " | 1577shop";
export const PAGE_SIZE = 12;

export function pageTitle(h1: string, page: number): string {
  return page > 1 ? `${h1} (หน้า ${page})${TITLE_SUFFIX}` : `${h1}${TITLE_SUFFIX}`;
}
export const SHORT_DESCRIPTION_COLLAPSE_AT = 200;
