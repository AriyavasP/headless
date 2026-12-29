import { decodeHtmlEntities } from "../htmlEntities";
import { mediaUrl, mediaSrcset } from "./media-url";
import { sanitizeWpHtml } from "./sanitize";
import { MappingError, type Brand, type Category, type Image, type Money, type Product, type ProductVideo } from "./types";

type Fields = Record<string, unknown>;

// Store API prices are already integer minor units ("99000" is ฿990.00): no division, no float.
const MINOR_UNITS = /^\d+$/;

function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isId(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

// Names the record and the field only, never a value from the payload.
function fail(subject: string, path: string): never {
  throw new MappingError(`${subject}: ${path}`);
}

function requireFields(value: unknown, subject: string, path: string): Fields {
  if (!isFields(value)) fail(subject, path);
  return value;
}

function requireList(value: unknown, subject: string, path: string): unknown[] {
  if (!Array.isArray(value)) fail(subject, path);
  return value;
}

function requireId(value: unknown, subject: string, path: string): number {
  if (!isId(value)) fail(subject, path);
  return value;
}

function requireNonNegativeInt(value: unknown, subject: string, path: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) fail(subject, path);
  return value;
}

function requireString(value: unknown, subject: string, path: string): string {
  if (typeof value !== "string") fail(subject, path);
  return value;
}

function requireText(value: unknown, subject: string, path: string): string {
  if (typeof value !== "string" || value === "") fail(subject, path);
  return value;
}

function requireFlag(value: unknown, subject: string, path: string): boolean {
  if (typeof value !== "boolean") fail(subject, path);
  return value;
}

function toMoney(value: unknown, currency: string, minorUnit: number, subject: string, path: string): Money {
  if (typeof value !== "string" || !MINOR_UNITS.test(value)) fail(subject, path);
  const amount = parseInt(value, 10);
  if (!Number.isSafeInteger(amount)) fail(subject, path);
  return { amount, currency, minorUnit };
}

function toCategory(fields: Fields, subject: string, prefix: string): Category {
  return {
    id: requireId(fields.id, subject, `${prefix}id`),
    slug: requireText(fields.slug, subject, `${prefix}slug`),
    name: decodeHtmlEntities(requireText(fields.name, subject, `${prefix}name`)),
    parent: requireNonNegativeInt(fields.parent ?? 0, subject, `${prefix}parent`),
  };
}

function toBrand(value: unknown, subject: string): Brand | null {
  if (value === undefined) return null;
  const [first] = requireList(value, subject, "brands");
  if (first === undefined) return null;
  const fields = requireFields(first, subject, "brands[0]");
  return {
    id: requireId(fields.id, subject, "brands[0].id"),
    slug: requireText(fields.slug, subject, "brands[0].slug"),
    name: decodeHtmlEntities(requireText(fields.name, subject, "brands[0].name")),
  };
}

function isVideoUrl(value: unknown): value is string {
  if (typeof value !== "string" || value === "") return false;
  if (value.startsWith("/")) {
    if (value.startsWith("//")) return false;
    const path = value.split(/[?#]/, 1)[0];
    return /\.mp4$/i.test(path);
  }
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return false;
    return /\.mp4$/i.test(url.pathname);
  } catch {
    return false;
  }
}

function toProductVideo(value: unknown): ProductVideo | undefined {
  if (!isFields(value)) return undefined;
  const src = value.src;
  if (!isVideoUrl(src)) return undefined;
  const poster = typeof value.poster === "string" && value.poster !== "" ? mediaUrl(value.poster) : undefined;
  return {
    src: mediaUrl(src),
    ...(poster !== undefined ? { poster } : {}),
  };
}

function toVideo(value: unknown): ProductVideo | undefined {
  if (!isFields(value)) return undefined;
  const rea = value.rea;
  if (!isFields(rea)) return undefined;
  return toProductVideo(rea.video);
}

export function mapProduct(raw: unknown): Product {
  const fields = isFields(raw) ? raw : {};
  const id = isId(fields.id) ? fields.id : fail("product unknown", "id");
  const subject = `product ${id}`;
  const slug = requireText(fields.slug, subject, "slug");
  const name = requireText(fields.name, subject, "name");

  const prices = requireFields(fields.prices, subject, "prices");
  const currency = requireText(prices.currency_code, subject, "prices.currency_code");
  const minorUnit = requireNonNegativeInt(prices.currency_minor_unit, subject, "prices.currency_minor_unit");
  const price = toMoney(prices.price, currency, minorUnit, subject, "prices.price");
  const regularPrice = toMoney(prices.regular_price, currency, minorUnit, subject, "prices.regular_price");
  const salePrice =
    prices.sale_price === "" ? null : toMoney(prices.sale_price, currency, minorUnit, subject, "prices.sale_price");

  const seenImageIds = new Set<number>();
  const images = requireList(fields.images, subject, "images")
    .map((value, i): Image => {
      const image = requireFields(value, subject, `images[${i}]`);
      const alt = requireString(image.alt, subject, `images[${i}].alt`);
      const rawSrcset = typeof image.srcset === "string" && image.srcset !== "" ? image.srcset : undefined;
      return {
        id: requireId(image.id, subject, `images[${i}].id`),
        src: mediaUrl(requireText(image.src, subject, `images[${i}].src`)),
        alt: alt === "" ? name : alt,
        ...(rawSrcset !== undefined ? { srcset: mediaSrcset(rawSrcset) } : {}),
      };
    })
    .filter((image) => {
      if (seenImageIds.has(image.id)) return false;
      seenImageIds.add(image.id);
      return true;
    });

  const categories = requireList(fields.categories, subject, "categories").map((value, i) =>
    toCategory(requireFields(value, subject, `categories[${i}]`), subject, `categories[${i}].`),
  );

  const video = toVideo(fields.extensions);

  return {
    id,
    slug,
    name,
    sku: requireString(fields.sku, subject, "sku"),
    price,
    regularPrice,
    salePrice,
    onSale: requireFlag(fields.on_sale, subject, "on_sale"),
    inStock: requireFlag(fields.is_in_stock, subject, "is_in_stock"),
    images,
    categories,
    brand: toBrand(fields.brands, subject),
    shortDescription: sanitizeWpHtml(requireString(fields.short_description, subject, "short_description")),
    description: sanitizeWpHtml(requireString(fields.description, subject, "description")),
    ...(video !== undefined ? { video } : {}),
  };
}

export function mapCategory(raw: unknown): Category {
  const fields = isFields(raw) ? raw : {};
  const id = isId(fields.id) ? fields.id : fail("category unknown", "id");
  return toCategory(fields, `category ${id}`, "");
}
