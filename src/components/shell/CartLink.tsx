import { CartIcon } from "@/components/icons";
import { cartStrings, strings } from "@/config/strings";
import { CartOpenLink } from "@/components/cart/CartOpenLink";
import { CartBadge } from "@/components/cart/CartBadge";
import { readCartCount } from "@/lib/woocommerce/cart-session";

function cartLabel(count: number): string {
  return `${strings.iconCart} ${count} ${cartStrings.itemUnit}`;
}

export async function CartLink() {
  const count = await readCartCount();

  return (
    <CartOpenLink
      href="/cart/"
      aria-label={cartLabel(count)}
      className="relative flex h-10 w-10 items-center justify-center text-ink transition-colors duration-200 hover:text-sky focus-visible:text-sky after:absolute after:-inset-0.5 after:content-[''] lg:after:hidden"
    >
      <CartIcon className="h-6 w-6" />
      <span
        aria-hidden="true"
        className="absolute right-0 top-[5px] flex h-[18px] w-[18px] items-center justify-center rounded-pill bg-sky text-[10px] font-medium text-link"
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
      className="relative flex h-10 w-10 items-center justify-center text-ink transition-colors duration-200 hover:text-sky focus-visible:text-sky after:absolute after:-inset-0.5 after:content-[''] lg:after:hidden"
    >
      <CartIcon className="h-6 w-6" />
      <span
        aria-hidden="true"
        className="absolute right-0 top-[5px] flex h-[18px] w-[18px] items-center justify-center rounded-pill bg-sky text-[10px] font-medium text-link"
      >
        0
      </span>
    </CartOpenLink>
  );
}
