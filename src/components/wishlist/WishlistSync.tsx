"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { syncWishlist } from "@/app/wishlist/sync-actions";
import { syncCollectedCoupons } from "@/app/cart/coupon-sync-actions";
import {
  isCouponsAccountLinked,
  readCollectedCoupons,
  replaceCollectedCoupons,
  setCouponsAccountLinked,
} from "@/lib/collectedCoupons";
import {
  isWishlistAccountLinked,
  readWishlist,
  replaceWishlist,
  setWishlistAccountLinked,
  updateWishlistAddedAt,
} from "@/lib/wishlist";

// Pages where the signed-in state changes. After leaving one of them the list is synced again,
// because the layout (and this component) stays mounted across client-side navigation.
const AUTH_PATHS = ["/login", "/register", "/auth", "/account"];

function isAuthPath(path: string | null): boolean {
  return path !== null && AUTH_PATHS.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

export function WishlistSync() {
  const pathname = usePathname();
  const previous = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const before = previous.current;
    previous.current = pathname;

    if (before !== undefined && !(isAuthPath(before) && !isAuthPath(pathname))) {
      return;
    }

    let cancelled = false;

    async function sync() {
      try {
        const result = await syncWishlist(readWishlist());
        if (cancelled) return;

        if (result.status === "ok") {
          replaceWishlist(result.ids);
          if (result.items && result.items.length > 0) {
            updateWishlistAddedAt(result.items);
          }
          setWishlistAccountLinked(true);
        } else if (result.status === "anonymous" && isWishlistAccountLinked()) {
          // The user signed out: do not leave their list on a shared browser.
          replaceWishlist([]);
          setWishlistAccountLinked(false);
        }
      } catch {
        // ignore sync failures
      }

      try {
        const c = await syncCollectedCoupons(readCollectedCoupons());
        if (cancelled) return;

        if (c.status === "ok") {
          replaceCollectedCoupons(c.codes);
          setCouponsAccountLinked(true);
        } else if (c.status === "anonymous" && isCouponsAccountLinked()) {
          // The user signed out: do not leave their coupons on a shared browser.
          replaceCollectedCoupons([]);
          setCouponsAccountLinked(false);
        }
      } catch {
        // ignore sync failures
      }
    }

    void sync();

    return () => {
      cancelled = true;
    };
  }, [pathname]);

  return null;
}
