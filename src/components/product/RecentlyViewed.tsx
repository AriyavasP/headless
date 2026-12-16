"use client";

import { useEffect, useState } from "react";
import type { CardProduct } from "@/components/catalogue/ProductCard";
import { ProductCarousel } from "@/components/home/ProductCarousel";
import { readRecentlyViewed, recordRecentlyViewed } from "@/lib/recently-viewed";

export function RecentlyViewed({ currentId }: { currentId: number }) {
  const [products, setProducts] = useState<CardProduct[]>([]);
  const [loadedFor, setLoadedFor] = useState<number | null>(null);
  const [loadingFor, setLoadingFor] = useState<number | null>(null);
  const [skeletonCount, setSkeletonCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const storedIds = readRecentlyViewed().filter((id) => id !== currentId);
    recordRecentlyViewed(currentId);
    setSkeletonCount(storedIds.length);

    if (storedIds.length === 0) {
      setProducts([]);
      setLoadedFor(currentId);
      setLoadingFor(null);
      return;
    }

    const controller = new AbortController();
    setLoadingFor(currentId);
    setLoadedFor(null);

    async function load() {
      try {
        const response = await fetch(`/api/recently-viewed/?ids=${storedIds.join(",")}`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Failed to load recently viewed products");

        const data = (await response.json()) as { items?: CardProduct[] };
        if (cancelled) return;

        const fetched = Array.isArray(data.items) ? data.items : [];
        const byId = new Map(fetched.map((product) => [product.id, product]));
        const ordered = storedIds
          .map((id) => byId.get(id))
          .filter((product): product is CardProduct => product !== undefined);

        setProducts(ordered);
        setLoadedFor(currentId);
        setLoadingFor(null);
      } catch {
        if (cancelled) return;
        setProducts([]);
        setLoadedFor(currentId);
        setLoadingFor(null);
      }
    }

    void load();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [currentId]);

  const showSkeleton = loadingFor === currentId && skeletonCount > 0;

  if (showSkeleton) {
    const placeholderCount = Math.min(skeletonCount, 4);

    return (
      <div className="mt-[60px]" data-testid="recently-viewed-skeleton" aria-busy="true">
        <h2 className="text-center font-footer text-[30px] leading-[1.21] font-semibold text-navy lg:text-[34px]">
          สินค้าที่ดูล่าสุด
        </h2>
        <div className="mt-[33px] grid grid-cols-2 gap-[15px] animate-pulse motion-reduce:animate-none md:grid-cols-3 lg:grid-cols-4 lg:gap-[30px]">
          {Array.from({ length: placeholderCount }, (_, index) => {
            const visibility =
              index === 2 ? "hidden md:block" : index === 3 ? "hidden lg:block" : "";

            return (
              <div key={index} className={visibility}>
                <div className="aspect-square w-full rounded-2xl bg-border" />
                <div className="mt-[15px] h-[18px] w-4/5 rounded bg-border" />
                <div className="mt-[6px] h-[18px] w-3/5 rounded bg-border" />
                <div className="mt-[11px] h-[25px] w-1/2 rounded bg-border" />
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const visibleProducts =
    loadedFor === currentId ? products.filter((product) => product.id !== currentId) : [];

  if (visibleProducts.length === 0) return null;

  return (
    <div className="mt-[60px]" data-testid="recently-viewed">
      <ProductCarousel title="สินค้าที่ดูล่าสุด" products={visibleProducts} />
    </div>
  );
}
