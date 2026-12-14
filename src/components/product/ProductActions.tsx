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
import { readWishlist, toggleWishlist } from "@/lib/wishlist";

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
    setWishlisted(readWishlist().includes(productId));
  }, [productId]);

  function handleWishlist() {
    setWishlisted(toggleWishlist(productId));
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
          className="group/fav relative inline-flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-pill border border-border bg-white text-ink transition-colors duration-250 hover:border-navy hover:bg-navy hover:text-white focus-visible:bg-navy focus-visible:text-white"
        >
          <HeartIcon className={wishlisted ? "size-5 fill-current text-sale" : "size-5"} />
          <span
            role="tooltip"
            aria-hidden="true"
            className="pointer-events-none absolute bottom-full left-1/2 z-10 hidden -translate-x-1/2 overflow-hidden pb-2 lg:block"
          >
            <span className="relative block translate-y-[calc(100%+0.75rem)] whitespace-nowrap rounded-md bg-navy px-3 py-1.5 font-head text-[11px] font-light text-white opacity-0 transition duration-250 ease-out group-hover/fav:translate-y-0 group-hover/fav:opacity-100 group-focus-visible/fav:translate-y-0 group-focus-visible/fav:opacity-100">
              {wishlisted ? "นำออกจากสินค้าถูกใจ" : "เพิ่มเป็นสินค้าถูกใจ"}
              <span className="absolute -bottom-1 left-1/2 size-2 -translate-x-1/2 rotate-45 bg-navy" />
            </span>
          </span>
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
