import { AddToCartButton } from "@/components/cart/AddToCartButton";
import { CardWishlistButton } from "@/components/catalogue/CardWishlistButton";
import type { DrawerPreview } from "@/components/cart/cartDrawerStore";
import { addToCartLabel, strings } from "@/config/strings";

/**
 * As live. From 1024 px the heart (top right) and a white "หยิบใส่ตะกร้า" pill (bottom) fade in over the photo while the
 * card is hovered or holds focus; below 1024 px they sit under the price, a navy pill and a round heart.
 */
export function CardActions({ id, name, flush = false, preview }: { id: number; name: string; flush?: boolean; preview?: DrawerPreview }) {
  const add = addToCartLabel(name);

  return (
    <>
      <div className={`pointer-events-none absolute top-0 hidden aspect-square lg:block ${flush ? "inset-x-0" : "inset-x-[15px]"}`}>
        <div className="pointer-events-auto absolute top-[15px] right-[15px] translate-y-1 opacity-0 transition duration-250 group-focus-within/card:translate-y-0 group-focus-within/card:opacity-100 group-hover/card:translate-y-0 group-hover/card:opacity-100">
          <CardWishlistButton productId={id} name={name} className="size-[45px]" />
        </div>
        <AddToCartButton
          productId={id}
          aria-label={add}
          preview={preview}
          className="pointer-events-auto absolute inset-x-[15px] bottom-[15px] flex h-11 translate-y-2 items-center justify-center rounded-pill border border-border bg-white bg-linear-to-r from-navy to-navy bg-left bg-no-repeat bg-[length:0%_100%] font-head text-sm font-semibold text-ink opacity-0 transition-[background-size,color,opacity,transform] duration-300 ease-out hover:bg-[length:100%_100%] hover:text-white focus-visible:bg-[length:100%_100%] focus-visible:text-white group-focus-within/card:translate-y-0 group-focus-within/card:opacity-100 group-hover/card:translate-y-0 group-hover/card:opacity-100"
        >
          {strings.addToCart}
        </AddToCartButton>
      </div>

      <div className="mt-[15px] flex items-center justify-center gap-2.5 lg:hidden">
        <AddToCartButton
          productId={id}
          aria-label={add}
          preview={preview}
          className="inline-flex h-[46px] w-[113px] items-center justify-center whitespace-nowrap rounded-pill bg-navy text-center font-head text-sm font-semibold text-white"
        >
          {strings.addToCart}
        </AddToCartButton>
        <CardWishlistButton productId={id} name={name} className="size-[45px]" />
      </div>
    </>
  );
}
