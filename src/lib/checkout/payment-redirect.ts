const DUMMY_BASE = "https://storefront.invalid";
const STOREFRONT_CHECKOUT_PATHS = new Set(["/checkout/success", "/checkout/return", "/checkout/pay"]);
const OMISE_HOSTS = new Set(["pay.omise.co", "api.omise.co"]);

function hasUnsafeCharacters(value: string): boolean {
  if (value.includes("\\")) return true;

  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code <= 0x1f || code === 0x7f) return true;
  }

  return /\s/.test(value);
}

function isStorefrontCheckoutPath(pathname: string): boolean {
  const normalized = pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  return STOREFRONT_CHECKOUT_PATHS.has(normalized);
}

export function safePaymentRedirect(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length === 0) return null;
  if (hasUnsafeCharacters(raw)) return null;

  let url: URL;

  if (raw.startsWith("/")) {
    if (raw.startsWith("//")) return null;

    try {
      url = new URL(raw, DUMMY_BASE);
    } catch {
      return null;
    }
  } else {
    try {
      url = new URL(raw);
    } catch {
      return null;
    }
  }

  if (
    (url.protocol === "http:" || url.protocol === "https:") &&
    isStorefrontCheckoutPath(url.pathname)
  ) {
    const params = new URLSearchParams(url.search);
    params.delete("key");
    const search = params.toString();
    return `${url.pathname}${search ? `?${search}` : ""}`;
  }

  if (url.protocol !== "https:") return null;
  if (!OMISE_HOSTS.has(url.hostname)) return null;
  if (url.username !== "" || url.password !== "" || url.port !== "") return null;

  return raw;
}
