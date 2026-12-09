import Link from "next/link";
import { AddToCartButton } from "@/components/cart/AddToCartButton";
import { CardWishlistButton } from "@/components/catalogue/CardWishlistButton";
import { addToCartLabel, strings } from "@/config/strings";
import { PriceView } from "./PriceView";
import type { CardProduct } from "./ProductCard";

const PLACEHOLDER = "/mock/placeholder.svg";

export function ProductListItem({ product }: { product: CardProduct }) {
  const image = product.images[0];

  return (
    <div className="flex flex-col gap-[20px] sm:flex-row sm:gap-[30px]">
      <Link href={`/product/${product.slug}/`} className="block w-full shrink-0 sm:w-[220px] lg:w-[30%]">
        <img
          src={image?.src ?? PLACEHOLDER}
          alt={image?.alt && image.alt !== product.name ? image.alt : ""}
          width={600}
          height={600}
          loading="lazy"
          className="aspect-square w-full bg-white object-cover"
        />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col justify-center">
        <Link
          href={`/product/${product.slug}/`}
          className="line-clamp-2 font-head text-[18px] leading-[1.25] font-semibold text-navy [overflow-wrap:anywhere]"
        >
          {product.name}
        </Link>
        <div className="mt-[36px] text-[18px]">
          <PriceView product={product} align="start" />
        </div>
        {product.excerpt && (
          <p className="mt-[15px] line-clamp-3 text-[15px] leading-[1.7] text-body">{product.excerpt}</p>
        )}
        <div className="mt-[62px] flex items-center gap-[10px]">
          <AddToCartButton
            productId={product.id}
            aria-label={addToCartLabel(product.name)}
            className="inline-flex h-[49px] min-w-[200px] items-center justify-center rounded-pill bg-navy px-8 font-head text-sm font-semibold text-white sm:min-w-[230px]"
          >
            {strings.addToCart}
          </AddToCartButton>
          <CardWishlistButton productId={product.id} name={product.name} className="size-[49px] border border-border" />
        </div>
      </div>
    </div>
  );
}
