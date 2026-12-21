"use client";

import { useEffect, useRef, useState, useSyncExternalStore, useTransition, type ReactNode } from "react";
import { addToCart } from "@/app/cart/actions";
import { cartStrings } from "@/config/strings";
import { trackAddToCart } from "@/lib/analytics/events";
import { bumpCartCount, setCartCount } from "./cartCountStore";
import {
  closeDrawer,
  getDrawerState,
  getServerDrawerState,
  openDrawerPending,
  setDrawerCart,
  subscribeDrawer,
  type DrawerPreview,
} from "./cartDrawerStore";
import { cartErrorMessage } from "./messages";

type Feedback = { ok: boolean; message: string };

type AddToCartButtonProps = {
  productId: number;
  className?: string;
  children: ReactNode;
  "aria-label"?: string;
  preview?: DrawerPreview;
};

export function AddToCartButton({ productId, className, children, "aria-label": ariaLabel, preview }: AddToCartButtonProps) {
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const inFlight = useRef(false);
  const drawer = useSyncExternalStore(subscribeDrawer, getDrawerState, getServerDrawerState);

  // "เพิ่มแล้ว" is only true while the product is in the cart: once the shopper removes it (drawer or cart page) the
  // button goes back to its normal label.
  useEffect(() => {
    if (!feedback?.ok || inFlight.current || isPending || drawer.status !== "ready") return;
    const inCart = drawer.cart?.items.some((item) => item.id === productId) ?? false;
    if (!inCart) setFeedback(null);
  }, [drawer, feedback, isPending, productId]);

  function handleClick() {
    if (inFlight.current) return;

    inFlight.current = true;
    // Optimistic: WordPress needs a few hundred ms per call, so the button and the header badge answer at once
    // and are corrected when the server replies.
    setFeedback({ ok: true, message: cartStrings.added });
    bumpCartCount(1);
    openDrawerPending(preview); // the drawer opens with a loading state and fills in when the server answers

    startTransition(async () => {
      try {
        const result = await addToCart(productId, 1);

        if (result.ok) {
          trackAddToCart(result.cart, productId);
          setCartCount(result.cart.itemsCount);
          setDrawerCart(result.cart);
        } else {
          bumpCartCount(-1);
          closeDrawer();
          setFeedback({ ok: false, message: cartErrorMessage(result.code) });
        }
      } catch {
        bumpCartCount(-1);
        closeDrawer();
        setFeedback({ ok: false, message: cartStrings.networkError });
      } finally {
        inFlight.current = false;
      }
    });
  }

  // The result shows inside the button, so it cannot be clipped by a carousel; the live region reads the whole message.
  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-disabled={isPending}
        aria-busy={isPending}
        aria-label={ariaLabel}
        className={className}
      >
        {feedback ? (feedback.ok ? cartStrings.addedShort : cartStrings.addFailed) : children}
      </button>
      <span role="status" className="sr-only">
        {feedback?.message}
      </span>
    </>
  );
}
