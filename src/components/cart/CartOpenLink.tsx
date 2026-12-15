"use client";

import Link from "next/link";
import type { ComponentProps, MouseEvent } from "react";
import { loadDrawerCart } from "@/app/cart/actions";
import { getCoupons } from "./couponCache";
import { warmRedeemConfig } from "./redeemConfig";
import { setCartCount } from "./cartCountStore";
import { openDrawer, primeDrawer } from "./cartDrawerStore";

let lastPrefetch = 0;
/** Start loading the cart when the pointer or finger reaches the icon, so the drawer is ready by the time it opens. */
function prefetch() {
  const now = Date.now();
  if (now - lastPrefetch < 10_000) return;
  lastPrefetch = now;
  void getCoupons().catch(() => undefined);
  void warmRedeemConfig().catch(() => undefined);
  loadDrawerCart().then(
    (data) => {
      if (data.error) return;
      primeDrawer(data.cart);
      setCartCount(data.cart?.itemsCount ?? 0);
    },
    () => undefined,
  );
}

/** The header cart icon: opens the drawer; a modified click or no JavaScript still goes to /cart/. */
export function CartOpenLink(props: ComponentProps<typeof Link>) {
  function onClick(e: MouseEvent<HTMLAnchorElement>) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    openDrawer();
  }
  return <Link {...props} onClick={onClick} onPointerEnter={prefetch} onFocus={prefetch} onTouchStart={prefetch} data-no-progress="" />;
}
