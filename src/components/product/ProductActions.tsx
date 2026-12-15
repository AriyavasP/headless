"use client";

import { CardWishlistButton } from "@/components/catalogue/CardWishlistButton";
import { strings } from "@/config/strings";
import { useProductPurchase } from "./useProductPurchase";

export function ProductActions({
  productId,
  inStock,
  name,
}: {
  productId: number;
  inStock: boolean;
  name: string;
}) {
  const { handleAdd, handleBuyNow, isPending, isBuying, feedback } = useProductPurchase({
    productId,
    inStock,
  });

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
        <CardWishlistButton productId={productId} name={name} tooltipSide="top" className="hidden h-[50px] w-[50px] shrink-0 border border-border lg:flex" />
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
