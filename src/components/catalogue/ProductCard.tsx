import Link from "next/link";
import type { Product } from "@/lib/woocommerce/types";
import { PriceView } from "./PriceView";

const PLACEHOLDER = "/mock/placeholder.svg";

export function ProductCard({ product }: { product: Product }) {
  const image = product.images[0];

  return (
    <Link
      href={`/product/${product.slug}/`}
      className="flex h-full flex-col px-[7.5px] focus-visible:-outline-offset-2! lg:px-[15px]"
    >
      <img
        src={image?.src ?? PLACEHOLDER}
        alt={image?.alt && image.alt !== product.name ? image.alt : ""}
        width={600}
        height={600}
        loading="lazy"
        className="aspect-square w-full bg-white object-cover"
      />
      <span className="mt-[10px] line-clamp-2 min-h-[45px] text-center font-head text-card-title font-semibold [overflow-wrap:anywhere]">
        {product.name}
      </span>
      <span className="mt-[10px] text-center">
        <PriceView product={product} />
      </span>
    </Link>
  );
}
