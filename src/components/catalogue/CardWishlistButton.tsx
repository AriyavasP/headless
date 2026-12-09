"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { CloseIcon, HeaderHeartIcon, HeartIcon } from "@/components/icons";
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
  const pathname = usePathname();
  const isWishlistPage = pathname?.startsWith("/wishlist");

  useEffect(() => {
    const sync = () => setSaved(readWishlist().includes(productId));
    sync();
    return subscribeWishlist(sync);
  }, [productId]);

  const tooltipText = isWishlistPage || saved ? "นำออกจากสินค้าถูกใจ" : "เพิ่มเป็นสินค้าถูกใจ";
  const heartHiddenOnWishlist = isWishlistPage ? "group-hover/fav:hidden group-focus-visible/fav:hidden" : "";

  return (
    <button
      type="button"
      aria-label={addToWishlistLabel(name)}
      aria-pressed={saved}
      onClick={() => toggleWishlist(productId)}
      className={`group/fav relative flex items-center justify-center rounded-pill transition-colors duration-250 ${
        saved
          ? "bg-navy text-white"
          : "bg-white text-ink hover:bg-navy hover:text-white focus-visible:bg-navy focus-visible:text-white"
      } ${className}`}
    >
      {saved ? (
        <HeartIcon className={`size-4 fill-current text-white ${heartHiddenOnWishlist}`} />
      ) : (
        <HeaderHeartIcon className={`size-[15px] ${heartHiddenOnWishlist}`} />
      )}
      {isWishlistPage && (
        <CloseIcon className="hidden size-4 group-hover/fav:block group-focus-visible/fav:block" />
      )}
      <span
        role="tooltip"
        aria-hidden="true"
        className="pointer-events-none absolute right-full top-1/2 mr-2 -translate-y-1/2 translate-x-3 whitespace-nowrap rounded-md bg-navy px-3 py-1.5 font-head text-xs text-white [clip-path:inset(-8px_-8px_-8px_100%)] transition-[clip-path,translate] duration-250 ease-out group-hover/fav:translate-x-0 group-hover/fav:[clip-path:inset(-8px_-8px_-8px_-8px)] group-focus-visible/fav:translate-x-0 group-focus-visible/fav:[clip-path:inset(-8px_-8px_-8px_-8px)]"
      >
        {tooltipText}
        <span className="absolute -right-1 top-1/2 size-2 -translate-y-1/2 rotate-45 bg-navy" />
      </span>
    </button>
  );
}
