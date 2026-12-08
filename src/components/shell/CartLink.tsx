import { BagIcon } from "@/components/icons";
import { cartStrings, strings } from "@/config/strings";
import { CartOpenLink } from "@/components/cart/CartOpenLink";
import { CartBadge } from "@/components/cart/CartBadge";
import { getCart } from "@/lib/woocommerce/cart-session";

function cartLabel(count: number): string {
  return `${strings.iconCart} ${count} ${cartStrings.itemUnit}`;
}

export async function CartLink() {
  const result = await getCart();
  const count = result.status === "ok" ? result.cart.itemsCount : 0;

  return (
    <CartOpenLink
      href="/cart/"
      aria-label={cartLabel(count)}
      className="relative flex h-11 w-11 items-center justify-center text-navy lg:h-10 lg:w-10"
    >
      <BagIcon className="h-6 w-6" />
      <span
        aria-hidden="true"
        className="absolute right-0 top-0 flex h-[18px] w-[18px] items-center justify-center rounded-pill bg-sky text-[10px] font-semibold text-link"
      >
        <CartBadge serverCount={count} />
      </span>
    </CartOpenLink>
  );
}

export function CartLinkFallback() {
  return (
    <CartOpenLink
      href="/cart/"
      aria-label={cartLabel(0)}
      className="relative flex h-11 w-11 items-center justify-center text-navy lg:h-10 lg:w-10"
    >
      <BagIcon className="h-6 w-6" />
      <span
        aria-hidden="true"
        className="absolute right-0 top-0 flex h-[18px] w-[18px] items-center justify-center rounded-pill bg-sky text-[10px] font-semibold text-link"
      >
        0
      </span>
    </CartOpenLink>
  );
}
