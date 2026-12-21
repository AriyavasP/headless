"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { addToCart } from "@/app/cart/actions";
import { setCartCount } from "@/components/cart/cartCountStore";
import {
  closeDrawer,
  openDrawer,
  openDrawerPending,
  setDrawerCart,
} from "@/components/cart/cartDrawerStore";
import { cartErrorMessage } from "@/components/cart/messages";
import { cartStrings } from "@/config/strings";
import { trackAddToCart } from "@/lib/analytics/events";

export type Feedback = { kind: "status" | "alert"; message: string };

export function useProductPurchase({
  productId,
  inStock,
}: {
  productId: number;
  inStock: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [isBuying, setIsBuying] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const inFlight = useRef(false);

  function handleAdd() {
    if (!inStock || inFlight.current) return;

    inFlight.current = true;
    setFeedback(null);
    openDrawerPending();

    startTransition(async () => {
      try {
        const result = await addToCart(productId, 1);

        if (result.ok) {
          trackAddToCart(result.cart, productId);
          setDrawerCart(result.cart);
          setCartCount(result.cart.itemsCount);
          openDrawer();
          setFeedback({ kind: "status", message: cartStrings.added });
        } else {
          closeDrawer();
          setFeedback({ kind: "alert", message: cartErrorMessage(result.code) });
        }
      } catch {
        closeDrawer();
        setFeedback({ kind: "alert", message: cartStrings.networkError });
      } finally {
        inFlight.current = false;
      }
    });
  }

  async function handleBuyNow() {
    if (!inStock || inFlight.current) return;

    inFlight.current = true;
    setFeedback(null);
    setIsBuying(true);

    try {
      const result = await addToCart(productId, 1);

      if (result.ok) {
        trackAddToCart(result.cart, productId);
        router.push("/checkout/");
      } else {
        setFeedback({ kind: "alert", message: cartErrorMessage(result.code) });
      }
    } catch {
      setFeedback({ kind: "alert", message: cartStrings.networkError });
    } finally {
      inFlight.current = false;
      setIsBuying(false);
    }
  }

  return { handleAdd, handleBuyNow, isPending, isBuying, feedback };
}
