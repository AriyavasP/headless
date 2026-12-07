import Link from "next/link";
import type { Product } from "@/lib/woocommerce/types";
import { PriceView } from "./PriceView";

const PLACEHOLDER = "/mock/placeholder.svg";

// Only what a card shows, so the home carousels do not ship whole products (descriptions) to the client.
export type CardProduct = Pick<Product, "id" | "slug" | "name" | "price" | "regularPrice" | "salePrice" | "onSale"> & {
  images: Pick<Product["images"][number], "src" | "alt">[];
};

export function toCardProduct(product: Product): CardProduct {
  const { id, slug, name, price, regularPrice, salePrice, onSale, images } = product;
  return { id, slug, name, price, regularPrice, salePrice, onSale, images: images.slice(0, 1).map(({ src, alt }) => ({ src, alt })) };
}

export function ProductCard({ product }: { product: CardProduct }) {
  const image = product.images[0];

  return (
    <Link
      href={`/product/${product.slug}/`}
      className="flex h-full flex-col px-[7.5px] focus-visible:-outline-offset-2 lg:px-[15px]"
    >
      <img
        src={image?.src ?? PLACEHOLDER}
        alt={image?.alt && image.alt !== product.name ? image.alt : ""}
        width={600}
        height={600}
        loading="lazy"
        className="aspect-square w-full bg-white object-cover"
      />
      {/* The title sits at the bottom of a two-line box: price tops align in a row and the price stays 10px under the text. */}
      <span className="mt-[10px] flex min-h-[45px] items-end">
        <span className="line-clamp-2 w-full text-center font-head text-card-title font-semibold [overflow-wrap:anywhere]">
          {product.name}
        </span>
      </span>
      <span className="mt-[10px] text-center">
        <PriceView product={product} />
      </span>
    </Link>
  );
}
