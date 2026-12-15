"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { getWishlistProducts } from "@/app/wishlist/actions";
import { ProductCard, type CardProduct } from "@/components/catalogue/ProductCard";
import { strings } from "@/config/strings";
import { readWishlist, readWishlistAddedAt, subscribeWishlist } from "@/lib/wishlist";

const PAGE_SIZE = 12;

const addedAtFormatter = new Intl.DateTimeFormat("th-TH-u-ca-buddhist", {
  timeZone: "Asia/Bangkok",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

function sortWishlistIds(ids: number[], addedAtMap: Record<number, string>): number[] {
  return ids
    .map((id, index) => ({
      id,
      addedAt: addedAtMap[id] ?? "",
      index,
      timestamp: addedAtMap[id] ? Date.parse(addedAtMap[id]) : NaN,
    }))
    .sort((a, b) => {
      const aMissing = a.addedAt === "" || Number.isNaN(a.timestamp);
      const bMissing = b.addedAt === "" || Number.isNaN(b.timestamp);
      if (aMissing && bMissing) return a.index - b.index;
      if (aMissing) return -1;
      if (bMissing) return 1;
      if (a.timestamp === b.timestamp) return a.index - b.index;
      return a.timestamp - b.timestamp;
    })
    .map((item) => item.id);
}

function WishlistSkeleton({ count }: { count: number }) {
  return (
    <div role="status" aria-busy="true">
      <p className="sr-only">กำลังโหลด</p>
      <div
        aria-hidden="true"
        className="-mx-[7.5px] grid grid-cols-2 gap-y-[30px] pb-[90px] md:grid-cols-3 lg:-mx-[15px] lg:grid-cols-4"
      >
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="min-w-0 animate-pulse px-[7.5px] motion-reduce:animate-none lg:px-[15px]">
            <div className="aspect-square bg-border" />
            <div className="mx-auto mt-[10px] h-4 w-3/4 bg-border" />
            <div className="mx-auto mt-[10px] h-4 w-1/3 bg-border" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function WishlistView() {
  const [ids, setIds] = useState<number[]>([]);
  const [addedAtMap, setAddedAtMap] = useState<Record<number, string>>({});
  const [sortedIds, setSortedIds] = useState<number[]>([]);
  const [products, setProducts] = useState<CardProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageLoading, setPageLoading] = useState(false);
  const [requestedCount, setRequestedCount] = useState(0);

  const mountedRef = useRef(true);
  const requestedIdsRef = useRef(new Set<number>());
  const pageCountRef = useRef(1);
  const inFlightCountRef = useRef(0);
  const initialLoadAttemptedRef = useRef(false);
  const sortedIdsRef = useRef<number[]>([]);
  sortedIdsRef.current = sortedIds;

  const load = async (idsToFetch: number[]) => {
    if (idsToFetch.length === 0) return;

    idsToFetch.forEach((id) => requestedIdsRef.current.add(id));
    setRequestedCount(requestedIdsRef.current.size);
    inFlightCountRef.current += 1;
    setPageLoading(true);

    try {
      const nextProducts = await getWishlistProducts(idsToFetch);
      if (!mountedRef.current) return;

      setProducts((prev) => {
        const existing = new Map(prev.map((p) => [p.id, p]));
        idsToFetch.forEach((id) => {
          const product = nextProducts.find((p) => p.id === id);
          if (product && !existing.has(id)) {
            existing.set(id, product);
          }
        });
        return [...existing.values()];
      });

      const receivedIds = new Set(nextProducts.map((p) => p.id));
      idsToFetch.forEach((id) => {
        if (!receivedIds.has(id)) {
          requestedIdsRef.current.delete(id);
        }
      });
      setRequestedCount(requestedIdsRef.current.size);
    } finally {
      inFlightCountRef.current -= 1;
      setPageLoading(inFlightCountRef.current > 0);
      if (!initialLoadAttemptedRef.current) {
        initialLoadAttemptedRef.current = true;
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    mountedRef.current = true;

    function sync() {
      const nextIds = readWishlist();
      const nextAddedAtMap = readWishlistAddedAt();
      const nextSortedIds = sortWishlistIds(nextIds, nextAddedAtMap);
      setIds(nextIds);
      setAddedAtMap(nextAddedAtMap);
      setSortedIds(nextSortedIds);

      const validIds = new Set(nextIds);
      requestedIdsRef.current = new Set(
        [...requestedIdsRef.current].filter((id) => validIds.has(id))
      );
      setRequestedCount(requestedIdsRef.current.size);

      const totalPages = Math.max(1, Math.ceil(nextSortedIds.length / PAGE_SIZE));
      const currentPageCount = Math.min(pageCountRef.current, totalPages);
      if (pageCountRef.current > totalPages) {
        pageCountRef.current = totalPages;
      }

      const targetCount = Math.min(currentPageCount * PAGE_SIZE, nextSortedIds.length);
      const targetIds = nextSortedIds.slice(0, targetCount);
      const missingIds = targetIds.filter((id) => !requestedIdsRef.current.has(id));

      setProducts((prev) => prev.filter((p) => nextIds.includes(p.id)));

      if (missingIds.length > 0) {
        void load(missingIds);
      } else if (!initialLoadAttemptedRef.current) {
        initialLoadAttemptedRef.current = true;
        setLoading(false);
      }
    }

    sync();
    const unsubscribe = subscribeWishlist(sync);

    return () => {
      mountedRef.current = false;
      unsubscribe();
    };
  }, []);

  function handleLoadMore() {
    if (pageLoading) return;
    const currentSortedIds = sortedIdsRef.current;
    const totalPages = Math.max(1, Math.ceil(currentSortedIds.length / PAGE_SIZE));
    const nextPageCount = pageCountRef.current + 1;
    if (nextPageCount > totalPages) return;

    const targetCount = Math.min(nextPageCount * PAGE_SIZE, currentSortedIds.length);
    const targetIds = currentSortedIds.slice(0, targetCount);
    const missingIds = targetIds.filter((id) => !requestedIdsRef.current.has(id));
    if (missingIds.length === 0) return;

    pageCountRef.current = nextPageCount;
    void load(missingIds);
  }

  if (loading) return <WishlistSkeleton count={Math.min(Math.max(ids.length, 4), 8)} />;

  const visibleProducts = products.filter((product) => ids.includes(product.id));

  if (ids.length === 0 || visibleProducts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center text-center">
        <p className="font-head text-navy">ไม่พบรายการสินค้า</p>
        <Link
          href="/products/"
          className="mb-[90px] mt-[30px] inline-flex h-[51px] items-center justify-center rounded-pill bg-navy px-10 font-head font-semibold text-white"
        >
          กลับไปช้อปปิ้ง
        </Link>
      </div>
    );
  }

  const productMap = new Map(products.map((product) => [product.id, product]));
  const orderedProducts = sortedIds
    .map((id) => productMap.get(id))
    .filter((product): product is CardProduct => product !== undefined);

  const hasMore = sortedIds.length > requestedCount;

  return (
    <>
      <div className="-mx-[7.5px] grid grid-cols-2 gap-y-[30px] pb-[90px] md:grid-cols-3 lg:-mx-[15px] lg:grid-cols-4">
        {orderedProducts.map((product) => {
          const addedAt = addedAtMap[product.id];
          const addedDate = addedAt ? new Date(addedAt) : null;
          const isValidAddedDate = addedDate !== null && !Number.isNaN(addedDate.getTime());

          return (
            <div key={product.id} className="min-w-0">
              <ProductCard
                product={product}
                actions
                footnote={
                  isValidAddedDate
                    ? `${strings.wishlistAddedAt} ${addedAtFormatter.format(addedDate)}`
                    : undefined
                }
              />
            </div>
          );
        })}
      </div>
      {hasMore && (
        <div className="flex flex-col items-center">
          <button
            type="button"
            onClick={handleLoadMore}
            disabled={pageLoading}
            className="mt-[30px] inline-flex h-[51px] min-w-[180px] items-center justify-center rounded-pill bg-navy px-[30px] py-[17px] text-base font-semibold text-white"
          >
            {pageLoading ? strings.sectionLoading : strings.showMore}
          </button>
        </div>
      )}
    </>
  );
}
