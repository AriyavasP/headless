import type { StoreApiCategory, StoreApiProduct } from "../types";
import photos from "./photos.json";

export const PRODUCT_COUNT = 30;

export const MOCK_CATEGORIES: StoreApiCategory[] = [
  { id: 21, name: "บำรุงผิว", slug: "skincare", parent: 0, count: 15 },
  { id: 22, name: "เพื่อสุขภาพ", slug: "product-health", parent: 0, count: 5 },
  { id: 23, name: "อาหารเสริม", slug: "healthy", parent: 0, count: 10 },
  { id: 24, name: "coming-soon", slug: "coming-soon", parent: 0, count: 0 },
  { id: 25, name: "mock-slow", slug: "mock-slow", parent: 0, count: 0 },
  { id: 26, name: "mock-error", slug: "mock-error", parent: 0, count: 0 },
  { id: 27, name: "mock-malformed", slug: "mock-malformed", parent: 0, count: 0 },
];

// Category ids of the three real categories, by position range.
function categoryFor(position: number): StoreApiCategory {
  if (position <= 15) return MOCK_CATEGORIES[0];
  if (position <= 20) return MOCK_CATEGORIES[1];
  return MOCK_CATEGORIES[2];
}

function nameFor(position: number): string {
  if (position === 3) return "ผลิตภัณฑ์บำรุงผิวสูตรเข้มข้นพิเศษ ".repeat(8).slice(0, 120);
  return `สินค้าตัวอย่าง ${position}`;
}

// Prices are minor-unit strings, as the Store API returns them.
function pricesFor(position: number): StoreApiProduct["prices"] {
  let regular = (590 + (position % 7) * 100) * 100;
  let sale = "";
  if (position === 1) regular = 179000;
  else if (position === 2) {
    regular = 129000;
    sale = "99000";
  } else if (position % 3 === 0) sale = String(regular - 10000);
  return {
    price: sale === "" ? String(regular) : sale,
    regular_price: String(regular),
    sale_price: sale,
    currency_code: "THB",
    currency_minor_unit: 2,
  };
}

// Position 5: short description over 200 plain characters, two paragraphs and a list.
const LONG_SHORT_DESCRIPTION =
  "<p>" + "ผลิตภัณฑ์บำรุงผิวสูตรอ่อนโยนสำหรับทุกสภาพผิว ".repeat(3) + "</p>" +
  "<p>" + "ช่วยให้ผิวกระจ่างใสและชุ่มชื้นยาวนานตลอดวัน ".repeat(2) + "</p>" +
  "<ul><li>เนื้อบางเบาซึมไว</li><li>ไม่เหนียวเหนอะหนะ</li><li>เหมาะกับการใช้ทุกวัน</li></ul>";

export function photoUrl(base: string): string {
  const entry = photos.find((p) => p.file.startsWith(`${base}.`));
  if (!entry) throw new Error(`photoUrl: no photo for ${base}`);
  return `/mock/products/${entry.file}`;
}

// Position 5: a table 8 columns wide of unbreakable text and an image declared 1200 px wide.
const WIDE_DESCRIPTION =
  "<table><tbody><tr>" +
  Array.from({ length: 8 }, (_, i) => `<td>${String.fromCharCode(65 + i).repeat(30)}</td>`).join("") +
  "</tr></tbody></table>" +
  `<img src="${photoUrl("sample-005-2")}" width="1200" height="1200" alt="">`;

function shortDescriptionFor(position: number): string {
  if (position === 1) return "<p>ครีมบำรุงผิวหน้า <strong>สูตรเข้มข้น</strong> ซึมไว ไม่เหนียวเหนอะหนะ</p>";
  if (position === 4) return "";
  if (position === 5) return LONG_SHORT_DESCRIPTION;
  return "<p>คำอธิบายสั้นของสินค้าตัวอย่าง</p>";
}

function descriptionFor(position: number): string {
  if (position === 1)
    return "<h3>วิธีใช้</h3><ul><li>ล้างหน้าให้สะอาด</li><li>ทาครีมบางๆ ทั่วใบหน้า</li><li>ใช้เช้าและเย็น</li></ul><p>เก็บในที่แห้งและไม่โดนแสงแดดโดยตรง</p>";
  if (position === 4) return "";
  if (position === 5) return WIDE_DESCRIPTION;
  return "<p>รายละเอียดสินค้าตัวอย่าง</p>";
}

function imagesFor(position: number, slug: string): StoreApiProduct["images"] {
  if (position === 4) return [];
  if (position === 5)
    return [
      { id: 1005, src: photoUrl(slug), alt: "" },
      { id: 2005, src: photoUrl(`${slug}-2`), alt: "" },
      { id: 3005, src: photoUrl(`${slug}-3`), alt: "" },
      { id: 4005, src: photoUrl(`${slug}-4`), alt: "" },
    ];
  return [{ id: 1000 + position, src: photoUrl(slug), alt: "" }];
}

function buildProduct(position: number): StoreApiProduct {
  const prices = pricesFor(position);
  const slug = `sample-${String(position).padStart(3, "0")}`;
  const category = categoryFor(position);
  return {
    id: 100 + position,
    name: nameFor(position),
    slug,
    sku: `MOCK-${String(position).padStart(3, "0")}`,
    short_description: shortDescriptionFor(position),
    description: descriptionFor(position),
    on_sale: prices.sale_price !== "",
    is_in_stock: position !== 6,
    prices,
    images: imagesFor(position, slug),
    categories: [{ id: category.id, name: category.name, slug: category.slug }],
    ...(position === 4 ? {} : { brands: [{ id: 301, name: "แบรนด์ตัวอย่าง", slug: "sample-brand" }] }),
  };
}

export const MOCK_PRODUCTS: StoreApiProduct[] = Array.from({ length: PRODUCT_COUNT }, (_, i) => buildProduct(i + 1));

// A record with no `prices`, for the mock-malformed category (mapping must throw).
export const MALFORMED_PRODUCT = {
  id: 9001,
  name: "Malformed sample",
  slug: "malformed-sample",
  sku: "MOCK-BAD",
  short_description: "",
  description: "",
  on_sale: false,
  is_in_stock: true,
  images: [],
  categories: [],
};

// Fixed ranking for the landing page's best sellers: product ids (100 + position), deliberately not ascending.
export const BEST_SELLER_IDS = [107, 102, 112, 101, 120, 105, 116, 109, 125, 103];
