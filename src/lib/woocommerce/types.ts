import type { PromoPopupData } from "../popup";

// raw, subset of Store API v1 product (shape of GET /wp-json/wc/store/v1/products)
export interface StoreApiProduct {
  id: number;
  name: string;
  slug: string;
  sku: string;
  short_description: string;
  description: string;
  on_sale: boolean;
  is_in_stock: boolean;
  prices: {
    price: string;
    regular_price: string;
    sale_price: string;
    currency_code: string;
    currency_minor_unit: number;
  };
  images: { id: number; src: string; alt: string; srcset?: string }[];
  categories: { id: number; name: string; slug: string }[];
  brands?: { id: number; name: string; slug: string }[];
  extensions?: {
    rea?: {
      video?: { src: string; poster: string } | null;
    };
    [key: string]: unknown;
  };
}

export interface StoreApiCategory {
  id: number;
  name: string;
  slug: string;
  parent: number;
  count: number;
}

// mapped, used everywhere in the app
export interface Money {
  amount: number;
  currency: string;
  minorUnit: number;
}

export interface Image {
  id: number;
  src: string;
  alt: string;
  srcset?: string;
}

export interface ProductVideo {
  src: string;
  poster?: string;
}

export interface Brand {
  id: number;
  slug: string;
  name: string;
}

export interface Category {
  id: number;
  slug: string;
  name: string;
  parent: number;
}

export interface Product {
  id: number;
  slug: string;
  name: string;
  sku: string;
  price: Money; // current price as Woo returns it
  regularPrice: Money;
  salePrice: Money | null; // null when sale_price is ""
  onSale: boolean;
  inStock: boolean;
  images: Image[]; // alt falls back to product name
  video?: ProductVideo;
  categories: Category[]; // parent 0 when the Store API omits it
  brand: Brand | null; // first of `brands`, else null
  shortDescription: string; // raw HTML, rendered only by P-02
  description: string; // raw HTML, rendered only by P-02
}

export interface ProductPage {
  products: Product[];
  total: number;
  totalPages: number;
}

export interface Post {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  date: string;
  image: { src: string; alt: string } | null;
  contentHtml: string;
}

export interface PostPage {
  posts: Post[];
  total: number;
  totalPages: number;
}

// upstream failed
export class WooError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WooError";
  }
}

// message: `product <id>: <field path>`
export class MappingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MappingError";
  }
}

// A coupon the shop offers every visitor (rea-auth plugin, GET /api/coupons).
export interface OfferedCoupon {
  id: number;
  code: string;
  name: string;
  discountType: string;
  amount: number;
  minSpend: number;
  expiresAt: string | null; // ISO 8601, null = never expires
}

export interface BankAccount {
  bankName: string;
  accountName: string;
  accountNumber: string;
  branch: string;
}

export interface ShopSettings {
  redeemMinAmount: number | null; // baht the cart must reach (without redeem products) to buy redeem products
  bankAccounts: BankAccount[];
  popup: PromoPopupData | null; // the home page popup banner, null when the owner has it off
}
