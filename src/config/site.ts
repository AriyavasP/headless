export const SITE_NAME = "1577shop";
export const TITLE_SUFFIX = " | 1577shop";
export const PAGE_SIZE = 12;

export function pageTitle(h1: string, page: number): string {
  return page > 1 ? `${h1} (หน้า ${page})${TITLE_SUFFIX}` : `${h1}${TITLE_SUFFIX}`;
}

const DEFAULT_SITE_URL = "https://www.1577shop.co.th";

export function siteUrl(): string {
  const raw = process.env.SITE_URL?.trim();
  if (!raw) return DEFAULT_SITE_URL;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return DEFAULT_SITE_URL;
  } catch {
    return DEFAULT_SITE_URL;
  }
  return raw.replace(/\/+$/, "");
}

// Only the live shop may be indexed. A staging or dev site (for example cicd.1577shop.net) must keep search engines out
// and, because canonical links and the sitemap use SITE_URL, must point them at itself, never at the live shop.
export function isIndexableSite(): boolean {
  return new URL(siteUrl()).hostname === new URL(DEFAULT_SITE_URL).hostname;
}

export const SHORT_DESCRIPTION_COLLAPSE_AT = 200;
