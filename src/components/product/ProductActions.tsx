"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { addToCart } from "@/app/cart/actions";
import { cartErrorMessage } from "@/components/cart/messages";
import { cartStrings, strings } from "@/config/strings";

const NOTE_ID = "purchase-unavailable";

const base =
  "inline-flex min-h-[50px] w-full items-center justify-center rounded-pill px-6 text-base font-semibold";

type Feedback = { kind: "status" | "alert"; message: string };

export function ProductActions({ productId, inStock }: { productId: number; inStock: boolean }) {
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [added, setAdded] = useState(false);
  const inFlight = useRef(false);

  function handleAdd() {
    if (!inStock || inFlight.current) return;

    inFlight.current = true;
    setFeedback(null);

    startTransition(async () => {
      try {
        const result = await addToCart(productId, 1);

        if (result.ok) {
          setAdded(true);
          setFeedback({ kind: "status", message: cartStrings.added });
        } else {
          setFeedback({ kind: "alert", message: cartErrorMessage(result.code) });
        }
      } catch {
        setFeedback({ kind: "alert", message: cartStrings.networkError });
      } finally {
        inFlight.current = false;
      }
    });
  }

  return (
    <div className="mt-4">
      <div className="flex flex-col gap-[10px]">
        <button
          type="button"
          onClick={handleAdd}
          aria-disabled={!inStock || isPending}
          aria-busy={isPending}
          className={`${base} ${inStock ? "bg-navy text-white" : "bg-border text-muted"}`}
        >
          {strings.addToCart}
        </button>
        <button
          type="button"
          aria-disabled="true"
          aria-describedby={NOTE_ID}
          className={`${base} cursor-default bg-sky text-link`}
        >
          {strings.buyNow}
        </button>
      </div>

      {feedback && (
        <p role={feedback.kind === "alert" ? "alert" : "status"} className="mt-3 text-sm text-muted">
          {feedback.message}
        </p>
      )}

      {added && (
        <Link
          href="/cart/"
          className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center rounded-pill bg-sky-soft px-5 text-base font-semibold text-link"
        >
          {cartStrings.viewCart}
        </Link>
      )}

      <p id={NOTE_ID} className="mt-3 text-sm text-muted">
        {strings.purchaseUnavailable}
      </p>
    </div>
  );
}
