"use client";

import { useEffect, useState } from "react";
import { HeartIcon } from "@/components/icons";
import { addToWishlistLabel } from "@/config/strings";

const WISHLIST_KEY = "rea.wishlist";
const WISHLIST_EVENT = "rea:wishlist";

function readWishlist(): number[] {
  try {
    const raw = window.localStorage.getItem(WISHLIST_KEY);
    if (raw === null) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id: unknown): id is number => typeof id === "number");
  } catch {
    return [];
  }
}

function writeWishlist(ids: number[]) {
  try {
    window.localStorage.setItem(WISHLIST_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage errors
  }
}

export function ProductWishlistFab({ productId, name }: { productId: number; name: string }) {
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    function sync() {
      setSaved(readWishlist().includes(productId));
    }

    sync();
    window.addEventListener(WISHLIST_EVENT, sync);
    return () => window.removeEventListener(WISHLIST_EVENT, sync);
  }, [productId]);

  function toggle() {
    const current = readWishlist();
    const next = current.includes(productId)
      ? current.filter((id) => id !== productId)
      : [...current, productId];

    writeWishlist(next);
    setSaved(next.includes(productId));
    window.dispatchEvent(new Event(WISHLIST_EVENT));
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
