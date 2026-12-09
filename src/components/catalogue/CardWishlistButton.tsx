"use client";

import { useEffect, useState } from "react";
import { HeaderHeartIcon, HeartIcon } from "@/components/icons";
import { addToWishlistLabel } from "@/config/strings";
import { readWishlist, subscribeWishlist, toggleWishlist } from "@/lib/wishlist";

export function CardWishlistButton({
  productId,
  name,
  className,
}: {
  productId: number;
  name: string;
  className: string;
}) {
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const sync = () => setSaved(readWishlist().includes(productId));
    sync();
    return subscribeWishlist(sync);
  }, [productId]);

  return (
    <button
      type="button"
      aria-label={addToWishlistLabel(name)}
      aria-pressed={saved}
      onClick={() => toggleWishlist(productId)}
      className={`flex items-center justify-center rounded-pill bg-white text-ink ${className}`}
    >
      {saved ? <HeartIcon className="size-4 fill-current text-sale" /> : <HeaderHeartIcon className="size-[15px]" />}
    </button>
  );
}
