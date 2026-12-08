"use client";

import { useEffect, useState } from "react";
import { HeartIcon } from "@/components/icons";
import { addToWishlistLabel } from "@/config/strings";
import { readWishlist, subscribeWishlist, toggleWishlist } from "@/lib/wishlist";

export function ProductWishlistFab({ productId, name }: { productId: number; name: string }) {
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    function sync() {
      setSaved(readWishlist().includes(productId));
    }

    sync();
    return subscribeWishlist(sync);
  }, [productId]);

  function toggle() {
    setSaved(toggleWishlist(productId));
  }

  return (
    <button
      type="button"
      aria-label={addToWishlistLabel(name)}
      aria-pressed={saved}
      onClick={toggle}
      className="absolute top-[15px] right-[15px] z-10 flex h-[50px] w-[50px] items-center justify-center rounded-pill border border-border bg-white text-ink lg:hidden"
    >
      <HeartIcon className={`size-5 ${saved ? "fill-current text-sale" : ""}`} />
    </button>
  );
}
