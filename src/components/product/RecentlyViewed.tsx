"use client";

import { useEffect, useState } from "react";
import { getWishlistProducts } from "@/app/wishlist/actions";
import type { CardProduct } from "@/components/catalogue/ProductCard";
import { ProductCarousel } from "@/components/home/ProductCarousel";
import { readRecentlyViewed, recordRecentlyViewed } from "@/lib/recently-viewed";

export function RecentlyViewed({ currentId }: { currentId: number }) {
  const [products, setProducts] = useState<CardProduct[]>([]);
  const [loadedFor, setLoadedFor] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    const storedIds = readRecentlyViewed().filter((id) => id !== currentId);
    recordRecentlyViewed(currentId);

    async function load() {
      if (storedIds.length === 0) {
        setProducts([]);
        setLoadedFor(currentId);
        return;
      }

      try {
        const fetched = await getWishlistProducts(storedIds);
        if (cancelled) return;

        const byId = new Map(fetched.map((product) => [product.id, product]));
        const ordered = storedIds
          .map((id) => byId.get(id))
          .filter((product): product is CardProduct => product !== undefined);

        setProducts(ordered);
        setLoadedFor(currentId);
      } catch {
        if (cancelled) return;
        setProducts([]);
        setLoadedFor(currentId);
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [currentId]);

  const visibleProducts =
    loadedFor === currentId ? products.filter((product) => product.id !== currentId) : [];

  if (visibleProducts.length === 0) return null;

  return (
    <div className="mt-[60px]" data-testid="recently-viewed">
      <ProductCarousel title="สินค้าที่ดูล่าสุด" products={visibleProducts} />
    </div>
  );
}
