import { company, socialLinks } from "@/config/footer";
import { siteUrl } from "@/config/site";
import { decodeHtmlEntities } from "@/lib/htmlEntities";
import type { Product } from "@/lib/woocommerce/types";

function absoluteUrl(value: string, base: string): string {
  try {
    return new URL(value, base).toString();
  } catch {
    return value;
  }
}

export function plainDescription(html: string, max = 155): string {
  if (!html) return "";
  const withoutBlocks = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ");
  const withoutTags = withoutBlocks.replace(/<[^>]*>/g, " ");
  const decoded = decodeHtmlEntities(withoutTags);
  const collapsed = decoded.replace(/\s+/g, " ").trim();
  if (max <= 0) return "";
  if (collapsed.length <= max) return collapsed;
  const limit = Math.max(0, max - 1);
  let cut = collapsed.slice(0, limit);
  const lastSpace = cut.lastIndexOf(" ");
  if (lastSpace > 0) cut = cut.slice(0, lastSpace);
  cut = cut.trimEnd();
  return `${cut}…`;
}

export function jsonLdString(obj: unknown): string {
  return (JSON.stringify(obj) ?? "").replace(/</g, "\\u003c");
}

export function productJsonLd(product: Product, url: string): Record<string, unknown> {
  const base = siteUrl();
  const images = product.images
    .map((image) => image.src.trim())
    .filter((src) => src.length > 0)
    .map((src) => absoluteUrl(src, base));
  const description = plainDescription(product.description) || plainDescription(product.shortDescription);
  const offer: Record<string, unknown> = {
    "@type": "Offer",
    price: String(product.price.amount / 10 ** product.price.minorUnit),
    availability: product.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
  };
  if (product.price.currency.trim() !== "") offer.priceCurrency = product.price.currency;
  if (url.trim() !== "") offer.url = url;

  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
  };
  if (images.length > 0) data.image = images;
  if (description !== "") data.description = description;
  if (product.brand && product.brand.name.trim() !== "") {
    data.brand = { "@type": "Brand", name: product.brand.name };
  }
  data.offers = offer;
  return data;
}

export function breadcrumbJsonLd(items: { name: string; url?: string }[]): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => {
      const entry: Record<string, unknown> = {
        "@type": "ListItem",
        position: index + 1,
        name: item.name,
      };
      if (item.url && item.url.trim() !== "") entry.item = item.url;
      return entry;
    }),
  };
}

export function organizationJsonLd(base: string): Record<string, unknown> {
  const normalizedBase = base.replace(/\/+$/, "");
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "1577shop",
    legalName: company.name,
    url: normalizedBase,
    logo: absoluteUrl("/brand/logo.webp", normalizedBase),
  };
  const sameAs = socialLinks.map((link) => link.href).filter((href) => href.trim() !== "");
  if (sameAs.length > 0) data.sameAs = sameAs;
  return data;
}
