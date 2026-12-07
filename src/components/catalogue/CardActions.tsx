import { AddToCartButton } from "@/components/cart/AddToCartButton";
import { HeartIcon } from "@/components/icons";
import { addToCartLabel, addToWishlistLabel, strings } from "@/config/strings";

const heart = (name: string, className: string) => (
  <button
    type="button"
    aria-disabled="true"
    aria-label={addToWishlistLabel(name)}
    title={strings.purchaseUnavailable}
    className={`flex cursor-default items-center justify-center rounded-pill bg-white text-ink ${className}`}
  >
    <HeartIcon className="size-4" />
  </button>
);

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
          {heart(name, "size-[45px] border border-border")}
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
        {heart(name, "size-11 border border-border")}
      </div>
    </>
  );
}
