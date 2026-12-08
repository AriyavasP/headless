"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { addToCart } from "@/app/cart/actions";
import { setCartCount } from "@/components/cart/cartCountStore";
import {
  closeDrawer,
  openDrawer,
  openDrawerPending,
  setDrawerCart,
} from "@/components/cart/cartDrawerStore";
import { cartErrorMessage } from "@/components/cart/messages";
import { HeartIcon } from "@/components/icons";
import { addToWishlistLabel, cartStrings, strings } from "@/config/strings";

const WISHLIST_KEY = "rea.wishlist";
const WISHLIST_EVENT = "rea:wishlist";

type Feedback = { kind: "status" | "alert"; message: string };

export function ProductActions({
  productId,
  inStock,
  name,
}: {
  productId: number;
  inStock: boolean;
  name: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [isBuying, setIsBuying] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [wishlisted, setWishlisted] = useState(false);
  const inFlight = useRef(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(WISHLIST_KEY);
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      if (Array.isArray(parsed) && parsed.includes(productId)) {
        setWishlisted(true);
      } else {
        setWishlisted(false);
      }
    } catch {
      setWishlisted(false);
    }
  }, [productId]);

  function readWishlist(): number[] {
    try {
      const raw = window.localStorage.getItem(WISHLIST_KEY);
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      if (Array.isArray(parsed)) {
        return parsed.filter((id): id is number => typeof id === "number");
      }
    } catch {
      return [];
    }
    return [];
  }

  function handleWishlist() {
    const ids = readWishlist();
    const next = ids.includes(productId)
      ? ids.filter((id) => id !== productId)
      : [...ids, productId];

    try {
      window.localStorage.setItem(WISHLIST_KEY, JSON.stringify(next));
    } catch {
      return;
    }

    setWishlisted(next.includes(productId));
    window.dispatchEvent(new Event(WISHLIST_EVENT));
  }

  function handleAdd() {
    if (!inStock || inFlight.current) return;

    inFlight.current = true;
    setFeedback(null);
    openDrawerPending();

    startTransition(async () => {
      try {
        const result = await addToCart(productId, 1);

        if (result.ok) {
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
        router.push("/cart/");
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

  return (
    <div className="mt-4">
      <div className="flex gap-[10px]">
        <button
          type="button"
          onClick={handleAdd}
          aria-disabled={!inStock || isPending}
          aria-busy={isPending}
          className={`h-[50px] flex-1 rounded-pill border px-5 py-[16.5px] text-base font-semibold ${
            inStock
              ? "border-navy bg-navy text-white"
              : "border-border bg-border text-muted"
          }`}
        >
          {strings.addToCart}
        </button>
        <button
          type="button"
          onClick={handleWishlist}
          aria-label={addToWishlistLabel(name)}
          aria-pressed={wishlisted}
          className="inline-flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-pill border border-border bg-white text-ink"
        >
          <HeartIcon className={wishlisted ? "size-5 fill-current text-sale" : "size-5"} />
        </button>
      </div>

      <button
        type="button"
        onClick={handleBuyNow}
        aria-disabled={!inStock || isBuying}
        aria-busy={isBuying}
        className={`mt-[15px] h-[50px] w-full rounded-pill px-5 py-[16.5px] text-base font-semibold ${
          inStock ? "bg-sky text-white" : "bg-border text-muted"
        }`}
      >
        {strings.buyNow}
      </button>

      {feedback && (
        <p role={feedback.kind === "alert" ? "alert" : "status"} className="mt-3 text-sm text-muted">
          {feedback.message}
        </p>
      )}
    </div>
  );
}
