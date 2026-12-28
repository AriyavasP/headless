import { decodeHtmlEntities } from "../htmlEntities";
import { sanitizeWpHtml } from "./sanitize";
import type { Post } from "./types";

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : null;
}

function stringField(record: Record<string, unknown> | null, key: string): string {
  const value = record?.[key];
  return typeof value === "string" ? value : "";
}

function rendered(record: Record<string, unknown> | null, key: string): string {
  return stringField(asRecord(record?.[key]), "rendered");
}

function plainText(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
}

export function mapPost(raw: unknown): Post {
  const post = asRecord(raw) ?? {};
  const title = plainText(rendered(post, "title"));
  let excerpt = plainText(rendered(post, "excerpt"));
  excerpt = excerpt.replace(/\s*\[\s*(?:…|&hellip;)\s*\]\s*$/u, "").trim();

  const embedded = asRecord(post._embedded);
  const media = embedded?.["wp:featuredmedia"];
  const featured = Array.isArray(media) ? asRecord(media[0]) : null;
  const sourceUrl = stringField(featured, "source_url");
  const alt = stringField(featured, "alt_text");

  return {
    id: typeof post.id === "number" ? post.id : 0,
    slug: stringField(post, "slug"),
    title,
    excerpt,
    date: stringField(post, "date"),
    image: sourceUrl ? { src: sourceUrl, alt } : null,
    contentHtml: sanitizeWpHtml(rendered(post, "content") || ""),
  };
}
