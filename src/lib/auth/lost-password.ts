export function getLostPasswordUrl(): string | null {
  const rawBase = process.env.WOOCOMMERCE_BASE_URL?.trim();
  if (!rawBase) {
    return null;
  }

  try {
    const base = new URL(rawBase);
    if (base.protocol !== "http:" && base.protocol !== "https:") {
      return null;
    }

    const basePath = base.pathname.replace(/\/+$/, "");
    return `${base.origin}${basePath}/my-account/lost-password/`;
  } catch {
    return null;
  }
}
