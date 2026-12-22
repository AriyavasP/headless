/** The popup banner the shop owner sets in WordPress (rea-auth plugin, WooCommerce > Settings > General). */
export interface PromoPopupData {
  id: string; // changes when the image changes, so visitors who closed the old popup see the new one
  imageUrl: string;
  width: number;
  height: number;
  alt: string;
  link: string; // a path on this storefront
}

export const DEFAULT_POPUP_LINK = "/products/";

const MAX_ID = 100;
const MAX_ALT = 200;
const MAX_URL = 2000;
const MAX_SIDE = 10000;

/** A path on this storefront only: "/products/" yes, "//host", "https://host" and "javascript:" no. */
export function safeStorefrontPath(value: unknown): string {
  if (typeof value !== "string") return DEFAULT_POPUP_LINK;
  const link = value.trim();
  if (link.length === 0 || link.length > 200) return DEFAULT_POPUP_LINK;
  return /^\/(?!\/)[A-Za-z0-9\-._~%/?=&#]*$/.test(link) ? link : DEFAULT_POPUP_LINK;
}

function safeImageUrl(value: unknown): string | null {
  if (typeof value !== "string" || value.length === 0 || value.length > MAX_URL) return null;
  if (/^\/(?!\/)/.test(value)) return value; // same site (the storefront proxies /wp-content/)
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function dimension(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value > 0 && value <= MAX_SIDE ? value : null;
}

/** Validates what the plugin sent. Anything unusable means no popup. */
export function parsePopup(raw: unknown): PromoPopupData | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const data = raw as Record<string, unknown>;
  if (typeof data.id !== "string" || data.id.length === 0 || data.id.length > MAX_ID) return null;
  const imageUrl = safeImageUrl(data.imageUrl);
  const width = dimension(data.width);
  const height = dimension(data.height);
  if (!imageUrl || !width || !height) return null;
  const alt = typeof data.alt === "string" ? data.alt.slice(0, MAX_ALT) : "";
  return { id: data.id, imageUrl, width, height, alt, link: safeStorefrontPath(data.link) };
}

const DISMISS_KEY = "rea-popup-dismissed";

export function isPopupDismissed(id: string): boolean {
  try {
    return window.sessionStorage.getItem(DISMISS_KEY) === id;
  } catch {
    return false;
  }
}

export function rememberPopupDismissed(id: string): void {
  try {
    window.sessionStorage.setItem(DISMISS_KEY, id);
  } catch {
    // private mode: the popup may show again on the next page load, which is harmless
  }
}
