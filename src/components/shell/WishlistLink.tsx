"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { HeaderHeartIcon } from "@/components/icons";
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
      className="relative hidden h-10 w-10 items-center justify-center text-ink transition-colors duration-200 hover:text-sky focus-visible:text-sky lg:flex"
    >
      <HeaderHeartIcon className="h-4 w-[19px]" />
      <span
        aria-hidden="true"
        className="absolute right-0 top-[5px] flex h-[18px] w-[18px] items-center justify-center rounded-pill bg-sky text-[10px] font-medium text-link"
      >
        {count}
      </span>
    </Link>
  );
}
