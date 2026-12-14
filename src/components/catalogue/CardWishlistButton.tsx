"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CloseIcon, HeaderHeartIcon, HeartIcon } from "@/components/icons";
import { addToWishlistLabel } from "@/config/strings";
import { readWishlist, subscribeWishlist, toggleWishlist } from "@/lib/wishlist";

export function CardWishlistButton({
  productId,
  name,
  className,
  tooltipSide = "left",
}: {
  productId: number;
  name: string;
  className: string;
  tooltipSide?: "left" | "top";
}) {
  const [saved, setSaved] = useState(false);
  const pathname = usePathname();
  const isWishlistPage = pathname?.startsWith("/wishlist");

  useEffect(() => {
    const sync = () => setSaved(readWishlist().includes(productId));
    sync();
    return subscribeWishlist(sync);
  }, [productId]);

  const tooltipText = isWishlistPage
    ? "นำออกจากสินค้าถูกใจ"
    : saved
      ? "ดูสินค้าถูกใจ"
      : "เพิ่มเป็นสินค้าถูกใจ";
  const heartHiddenOnWishlist = isWishlistPage ? "group-hover/fav:hidden group-focus-visible/fav:hidden" : "";
  const sharedClassName = `group/fav relative flex items-center justify-center rounded-pill transition-colors duration-250 ${
    saved
      ? "bg-navy text-white"
      : "bg-white text-ink hover:bg-navy hover:text-white focus-visible:bg-navy focus-visible:text-white"
  } ${className}`;
  const inner = (
    <>
      {saved ? (
        <HeartIcon className={`size-4 fill-current text-white ${heartHiddenOnWishlist}`} />
      ) : (
        <HeaderHeartIcon className={`size-[15px] ${heartHiddenOnWishlist}`} />
      )}
      {isWishlistPage && (
        <CloseIcon className="hidden size-4 group-hover/fav:block group-focus-visible/fav:block" />
      )}
      {tooltipSide === "left" ? (
        <span
          role="tooltip"
          aria-hidden="true"
          className="pointer-events-none absolute right-full top-1/2 -translate-y-1/2 overflow-hidden pr-2"
        >
          <span className="relative block translate-x-[calc(100%+0.75rem)] whitespace-nowrap rounded-md bg-navy px-3 py-1.5 font-head text-[11px] font-light text-white opacity-0 transition duration-250 ease-out group-hover/fav:translate-x-0 group-hover/fav:opacity-100 group-focus-visible/fav:translate-x-0 group-focus-visible/fav:opacity-100">
            {tooltipText}
            <span className="absolute -right-1 top-1/2 size-2 -translate-y-1/2 rotate-45 bg-navy" />
          </span>
        </span>
      ) : (
        <span
          role="tooltip"
          aria-hidden="true"
          className="pointer-events-none absolute bottom-full left-1/2 z-10 -translate-x-1/2 overflow-hidden pb-2"
        >
          <span className="relative block translate-y-[calc(100%+0.75rem)] whitespace-nowrap rounded-md bg-navy px-3 py-1.5 font-head text-[11px] font-light text-white opacity-0 transition duration-250 ease-out group-hover/fav:translate-y-0 group-hover/fav:opacity-100 group-focus-visible/fav:translate-y-0 group-focus-visible/fav:opacity-100">
            {tooltipText}
            <span className="absolute -bottom-1 left-1/2 size-2 -translate-x-1/2 rotate-45 bg-navy" />
          </span>
        </span>
      )}
    </>
  );

  if (saved && !isWishlistPage) {
    return (
      <Link href="/wishlist/" aria-label="ดูสินค้าถูกใจ" className={sharedClassName}>
        {inner}
      </Link>
    );
  }

  return (
    <button
      type="button"
      aria-label={addToWishlistLabel(name)}
      aria-pressed={saved}
      onClick={() => toggleWishlist(productId)}
      className={sharedClassName}
    >
      {inner}
    </button>
  );
}
