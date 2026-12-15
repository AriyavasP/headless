"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CloseIcon, HeaderHeartIcon, HeartIcon } from "@/components/icons";
import { addToWishlistLabel } from "@/config/strings";
import { readWishlist, subscribeWishlist, toggleWishlistConfirmed } from "@/lib/wishlist";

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
  const [busy, setBusy] = useState(false);
  const mounted = useRef(true);
  const pathname = usePathname();
  const isWishlistPage = pathname?.startsWith("/wishlist");

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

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
  const handleClick = async () => {
    if (busy) return;
    setBusy(true);
    const started = Date.now();
    await Promise.race([
      toggleWishlistConfirmed(productId),
      new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 3000)),
    ]);
    await new Promise<void>((resolve) =>
      setTimeout(resolve, Math.max(0, 400 - (Date.now() - started)))
    );
    if (mounted.current) setBusy(false);
  };
  const inner = (
    <>
      {busy ? (
        // Eight dots in a ring, fading from the lead dot; the ring turns in 8 steps so it reads as a dot spinner.
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="currentColor"
          className="size-4 animate-spin [animation-duration:0.8s] [animation-timing-function:steps(8,end)] motion-reduce:animate-none"
        >
          <circle cx="12" cy="3" r="2" opacity="1" />
          <circle cx="18.36" cy="5.64" r="2" opacity="0.875" />
          <circle cx="21" cy="12" r="2" opacity="0.75" />
          <circle cx="18.36" cy="18.36" r="2" opacity="0.625" />
          <circle cx="12" cy="21" r="2" opacity="0.5" />
          <circle cx="5.64" cy="18.36" r="2" opacity="0.375" />
          <circle cx="3" cy="12" r="2" opacity="0.25" />
          <circle cx="5.64" cy="5.64" r="2" opacity="0.125" />
        </svg>
      ) : (
        <>
          {saved ? (
            <HeartIcon className={`size-4 fill-current text-white ${heartHiddenOnWishlist}`} />
          ) : (
            <HeaderHeartIcon className={`size-[15px] ${heartHiddenOnWishlist}`} />
          )}
          {isWishlistPage && (
            <CloseIcon className="hidden size-4 group-hover/fav:block group-focus-visible/fav:block" />
          )}
        </>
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

  if (saved && !isWishlistPage && !busy) {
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
      aria-busy={busy}
      onClick={handleClick}
      className={sharedClassName}
    >
      {inner}
    </button>
  );
}
