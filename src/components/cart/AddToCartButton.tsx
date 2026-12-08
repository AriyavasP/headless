"use client";

import { useRef, useState, useTransition, type ReactNode } from "react";
import { addToCart } from "@/app/cart/actions";
import { cartStrings } from "@/config/strings";
import { cartErrorMessage } from "./messages";

type Feedback = { ok: boolean; message: string };

type AddToCartButtonProps = {
  productId: number;
  className?: string;
  children: ReactNode;
  "aria-label"?: string;
};

export function AddToCartButton({ productId, className, children, "aria-label": ariaLabel }: AddToCartButtonProps) {
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const inFlight = useRef(false);

  function handleClick() {
    if (inFlight.current) return;

    inFlight.current = true;
    setFeedback(null);

    startTransition(async () => {
      try {
        const result = await addToCart(productId, 1);

        if (result.ok) {
          setFeedback({ ok: true, message: cartStrings.added });
        } else {
          setFeedback({ ok: false, message: cartErrorMessage(result.code) });
        }
      } catch {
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
        {isPending ? cartStrings.addingShort : feedback ? (feedback.ok ? cartStrings.addedShort : cartStrings.addFailed) : children}
      </button>
      <span role="status" className="sr-only">
        {feedback?.message}
      </span>
    </>
  );
}
