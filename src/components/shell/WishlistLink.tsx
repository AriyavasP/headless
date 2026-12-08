"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { HeartIcon } from "@/components/icons";
import { strings } from "@/config/strings";
import { readWishlist, subscribeWishlist } from "@/lib/wishlist";

export function WishlistLink() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const updateCount = () => {
      setCount(readWishlist().length);
    };

    updateCount();
    return subscribeWishlist(updateCount);
  }, []);

  return (
    <Link
      href="/wishlist/"
      aria-label={strings.iconWishlist}
      className="relative hidden h-10 w-10 items-center justify-center text-navy lg:flex"
    >
      <HeartIcon className="h-6 w-6" />
      <span
        aria-hidden="true"
        className="absolute right-0 top-0 flex h-[18px] w-[18px] items-center justify-center rounded-pill bg-sky text-[10px] font-semibold text-link"
      >
        {count}
      </span>
    </Link>
  );
}
