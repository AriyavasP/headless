// When PUBLIC_URL is set (e.g. an ngrok tunnel), image URLs from WooCommerce are rewritten to root-relative paths so the Next server can proxy them. This prevents client devices from trying to reach the local WordPress origin directly.
export function mediaUrl(src: string): string {
  const publicUrl = (process.env.PUBLIC_URL ?? "").trim();
  const wooBase = (process.env.WOOCOMMERCE_BASE_URL ?? "").trim();
  if (!publicUrl || !wooBase) return src;
  let origin: string;
  try {
    origin = new URL(wooBase).origin;
  } catch {
    return src;
  }
  if (src.startsWith(origin + "/")) {
    return src.slice(origin.length);
  }
  return src;
}

export function mediaSrcset(srcset: string): string {
  const publicUrl = (process.env.PUBLIC_URL ?? "").trim();
  const wooBase = (process.env.WOOCOMMERCE_BASE_URL ?? "").trim();
  if (!publicUrl || !wooBase) return srcset;
  let origin: string;
  try {
    origin = new URL(wooBase).origin;
  } catch {
    return srcset;
  }
  // Replace every occurrence of the origin with an empty string.
  return srcset.split(origin).join("");
}
