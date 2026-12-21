import type { MetadataRoute } from "next";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { siteUrl } from "@/config/site";
import { getWooClient } from "@/lib/woocommerce";

export const dynamic = "force-dynamic";

const pagesDir = join(process.cwd(), "src/content/pages");
const titlesPath = join(pagesDir, "_titles.json");

function htmlPathFor(key: string): string {
  return join(pagesDir, `${key.replace(/\//g, "__")}.html`);
}

function pageUrl(base: string, path: string): string {
  return `${base}/${path.replace(/^\/+|\/+$/g, "")}/`;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const entries: MetadataRoute.Sitemap = [
    { url: `${base}/` },
    { url: `${base}/products/` },
    { url: `${base}/blogs/` },
    { url: `${base}/coupons/` },
  ];

  try {
    const titles = JSON.parse(await readFile(titlesPath, "utf8")) as Record<string, string>;
    for (const key of Object.keys(titles)) {
      try {
        const html = await readFile(htmlPathFor(key), "utf8");
        if (html.trim().length > 0) {
          entries.push({ url: pageUrl(base, key) });
        }
      } catch {
        // Skip pages without a readable html file.
      }
    }
  } catch {
    // Skip static pages when the titles file cannot be read.
  }

  try {
    const client = getWooClient();
    const categories = await client.listCategories();
    for (const category of categories) {
      if (category.slug === "redeem" || category.slug === "uncategorized") continue;
      entries.push({ url: `${base}/product-category/${category.slug}/` });
    }
  } catch {
    // Skip categories when the data source fails.
  }

  try {
    const client = getWooClient();
    const brands = await client.listBrands();
    for (const brand of brands) {
      entries.push({ url: `${base}/product-brand/${brand.slug}/` });
    }
  } catch {
    // Skip brands when the data source fails.
  }

  // No catch here on purpose: an error response makes crawlers retry, while a sitemap
  // silently missing every product would be taken as the truth.
  const client = getWooClient();
  for (let page = 1; page <= 200; page++) {
    const result = await client.listProducts({ page, perPage: 48 });
    for (const product of result.products) {
      if (product.categories.some((category) => category.slug === "redeem")) continue;
      entries.push({ url: `${base}/product/${product.slug}/` });
    }
    if (result.products.length === 0 || page >= result.totalPages) break;
  }

  try {
    const client = getWooClient();
    for (let page = 1; page <= 100; page++) {
      const result = await client.listPosts({ page, perPage: 50 }).catch(() => null);
      if (!result) break;
      for (const post of result.posts) {
        entries.push({ url: `${base}/blogs/${encodeURIComponent(post.slug)}/` });
      }
      if (result.posts.length === 0 || page >= result.totalPages) break;
    }
  } catch {
    // Skip posts when the data source fails.
  }

  return entries;
}
