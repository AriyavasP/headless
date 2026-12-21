"use client";

import { useEffect, useRef } from "react";
import { clearCartAfterOrder } from "@/app/checkout/actions";
import { setCartCount } from "@/components/cart/cartCountStore";
import { setDrawerCart } from "@/components/cart/cartDrawerStore";

/** The cookie is not enough: the drawer and the badge keep their own copy of the ordered cart. */
async function clearOrderedCart() {
  await clearCartAfterOrder();
  setDrawerCart(null);
  setCartCount(0);
}

export default function ClearCartOnMount({
  orderId,
}: {
  orderId?: string | number;
}) {
  const clearedRef = useRef(false);

  useEffect(() => {
    if (clearedRef.current) return;
    clearedRef.current = true;

    if (orderId === undefined) {
      void clearOrderedCart().catch(() => {});
      return;
    }

    const storageKey = "rea-cart-cleared-" + orderId;
    let alreadyCleared = false;
    let storageAvailable = true;

    try {
      alreadyCleared = window.localStorage.getItem(storageKey) !== null;
    } catch {
      storageAvailable = false;
    }

    if (alreadyCleared) return;

    void clearOrderedCart()
      .then(() => {
        if (!storageAvailable) return;
        try {
          window.localStorage.setItem(storageKey, "1");
        } catch {
          // Ignore storage failures.
        }
      })
      .catch(() => {});
  }, [orderId]);

  return null;
}
