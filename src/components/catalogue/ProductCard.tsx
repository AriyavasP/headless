import Link from "next/link";
import type { ReactNode } from "react";
import type { Product } from "@/lib/woocommerce/types";
import { getPriceDisplay } from "@/lib/pricing";
import { formatMoney } from "@/lib/money";
import { CardActions } from "./CardActions";
import { PriceView } from "./PriceView";

const PLACEHOLDER = "/mock/placeholder.svg";
const EXCERPT_LIMIT = 320;

// Only what a card shows, so the home carousels do not ship whole products (descriptions) to the client.
export type CardProduct = Pick<Product, "id" | "slug" | "name" | "price" | "regularPrice" | "salePrice" | "onSale"> & {
  images: Pick<Product["images"][number], "src" | "alt" | "srcset">[];
  excerpt?: string;
};

export function toCardProduct(product: Product): CardProduct {
  const { id, slug, name, price, regularPrice, salePrice, onSale, images } = product;
  return { id, slug, name, price, regularPrice, salePrice, onSale, images: images.slice(0, 1).map(({ src, alt, srcset }) => ({ src, alt, ...(srcset !== undefined ? { srcset } : {}) })) };
}

function toExcerpt(value: string | undefined): string {
  if (!value) {
    return "";
  }

  const text = value
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)))
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

  return text.length > EXCERPT_LIMIT ? `${text.slice(0, EXCERPT_LIMIT)}...` : text;
}

export function toListProduct(product: Product): CardProduct {
  return {
    ...toCardProduct(product),
    excerpt: toExcerpt(product.shortDescription || product.description),
  };
}

export function ProductCard({ product, flush = false, actions = false, footnote, priority = false }: { product: CardProduct; flush?: boolean; actions?: boolean; footnote?: ReactNode; priority?: boolean | "high" }) {
  const image = product.images[0];
  const priceDisplay = getPriceDisplay(product);
  const preview = {
    name: product.name,
    image: product.images[0]?.src ?? null,
    price: formatMoney(priceDisplay.kind === "single" ? priceDisplay.price : priceDisplay.sale),
  };

  const link = (
    <Link
      href={`/product/${product.slug}/`}
      className={`flex h-full flex-col focus-visible:-outline-offset-2 ${flush ? "" : "px-[7.5px] lg:px-[15px]"}`}
    >
      <img
        src={image?.src ?? PLACEHOLDER}
        alt={image?.alt || product.name}
        width={600}
        height={600}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority === "high" ? "high" : undefined}
        srcSet={image?.srcset}
        sizes={image?.srcset ? "(min-width: 1024px) 25vw, 50vw" : undefined}
        className={`aspect-square w-full bg-white object-cover ${flush ? "rounded-2xl" : ""}`}
      />
      {/* The title sits at the bottom of a two-line box: price tops align in a row and the price stays 10px under the text. */}
      <span className={`flex items-end ${flush ? "mt-[15px] min-h-[48px]" : "mt-[15px] min-h-[36px] leading-[18px]"}`}>
        <span className={`line-clamp-2 w-full text-center text-card-title font-semibold [overflow-wrap:anywhere] ${flush ? "font-footer" : "font-head leading-[18px]!"}`}>
          {product.name}
        </span>
      </span>
      <span className={`text-center ${flush ? "mt-[11px] min-h-[25px]" : "mt-[11px] min-h-[25px] leading-[25px]"}`}>
        <PriceView product={product} />
      </span>
      {footnote && (
        <span className="mt-1 block text-center text-xs text-muted">
          {footnote}
        </span>
      )}
    </Link>
  );

  if (!flush && !actions) return link;
  return (
    <div className="group/card relative flex h-full flex-col">
      <div className="flex flex-1 flex-col">{link}</div>
      <CardActions id={product.id} name={product.name} flush={flush} preview={preview} />
    </div>
  );
}
