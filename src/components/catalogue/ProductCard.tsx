import Link from "next/link";
import type { Product } from "@/lib/woocommerce/types";
import { PriceView } from "./PriceView";

const PLACEHOLDER = "/mock/placeholder.svg";

export function ProductCard({ product }: { product: Product }) {
  const image = product.images[0];

  return (
    <Link
      href={`/product/${product.slug}/`}
      className="flex h-full flex-col overflow-hidden rounded-card border border-border bg-white lg:hover:border-muted"
    >
      <img
        src={image?.src ?? PLACEHOLDER}
        alt={image?.alt && image.alt !== product.name ? image.alt : ""}
        width={600}
        height={600}
        loading="lazy"
        className="aspect-square w-full object-cover"
      />
      <span className="flex flex-1 flex-col gap-2 p-3 lg:p-4">
        <span className="text-sm leading-relaxed [overflow-wrap:anywhere] lg:text-base">{product.name}</span>
        <span className="mt-auto">
          <PriceView product={product} />
        </span>
      </span>
    </Link>
  );
}
