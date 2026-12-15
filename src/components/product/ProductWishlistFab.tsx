"use client";

import { CardWishlistButton } from "@/components/catalogue/CardWishlistButton";

export function ProductWishlistFab({ productId, name }: { productId: number; name: string }) {
  // The wrapper does the positioning: the button's own base classes include `relative`, which would beat `absolute`.
  return (
    <span className="absolute top-[15px] right-[15px] z-10 lg:hidden">
      <CardWishlistButton productId={productId} name={name} tooltipSide="left" className="h-[50px] w-[50px] border border-border" />
    </span>
  );
}
