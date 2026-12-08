import { AddToCartButton } from "@/components/cart/AddToCartButton";
import { CardWishlistButton } from "@/components/catalogue/CardWishlistButton";
import { addToCartLabel, strings } from "@/config/strings";

/**
 * As live. From 1024 px the heart (top right) and a white "หยิบใส่ตะกร้า" pill (bottom) fade in over the photo while the
 * card is hovered or holds focus; below 1024 px they sit under the price, a navy pill and a round heart.
 */
export function CardActions({ id, name }: { id: number; name: string }) {
  const add = addToCartLabel(name);

  return (
    <>
      <div className="pointer-events-none absolute inset-x-0 top-0 hidden aspect-square lg:block">
        <div className="pointer-events-auto absolute top-[15px] right-[15px] translate-y-1 opacity-0 transition duration-250 group-focus-within/card:translate-y-0 group-focus-within/card:opacity-100 group-hover/card:translate-y-0 group-hover/card:opacity-100">
          <CardWishlistButton productId={id} name={name} className="size-[45px] border border-border" />
        </div>
        <AddToCartButton
          productId={id}
          aria-label={add}
          className="pointer-events-auto absolute inset-x-[15px] bottom-4 flex h-11 translate-y-2 items-center justify-center rounded-pill border border-border bg-white font-head text-sm font-semibold text-ink opacity-0 transition duration-250 group-focus-within/card:translate-y-0 group-focus-within/card:opacity-100 group-hover/card:translate-y-0 group-hover/card:opacity-100"
        >
          {strings.addToCart}
        </AddToCartButton>
      </div>

      <div className="mt-[15px] flex items-center justify-center gap-2.5 lg:hidden">
        <AddToCartButton
          productId={id}
          aria-label={add}
          className="inline-flex min-h-[54px] w-[92px] items-center justify-center rounded-pill bg-navy px-3 text-center font-head text-sm leading-[1.2] font-semibold text-white"
        >
          {strings.addToCart}
        </AddToCartButton>
        <CardWishlistButton productId={id} name={name} className="size-11 border border-border" />
      </div>
    </>
  );
}
