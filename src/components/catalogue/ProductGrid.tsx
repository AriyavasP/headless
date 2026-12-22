"use client";

import { useState, useTransition } from "react";
import { loadMoreProducts } from "@/app/products/actions";
import { DotSpinner } from "./DotSpinner";
import { LISTING_PAGE_SIZE, type ListingState } from "./listing-params";
import { ProductCard, type CardProduct } from "./ProductCard";
import { ProductListItem } from "./ProductListItem";

const LOAD_MORE_LABEL = "โหลดเพิ่ม";
const LOADING_LABEL = "กำลังโหลด...";
const LOAD_ERROR_LABEL = "โหลดสินค้าเพิ่มไม่สำเร็จ";

function viewedLabel(shown: number, total: number) {
  return `คุณดูแล้ว ${shown} จาก ${total} ผลลัพธ์`;
}

function resetKeyFor(state: ListingState, total: number) {
  return `${state.categories.join(",")}|${state.brands.join(",")}|${state.group}|${state.minPrice ?? ''}|${state.maxPrice ?? ''}|${state.q}|${state.orderby}|${state.view}|${total}`;
}

export function ProductGrid({ state, initial, total }: { state: ListingState; initial: CardProduct[]; total: number }) {
  const resetKey = resetKeyFor(state, total);
  const [items, setItems] = useState(initial);
  const [page, setPage] = useState(1);
  const [failed, setFailed] = useState(false);
  const [previousResetKey, setPreviousResetKey] = useState(resetKey);
  const [isPending, startTransition] = useTransition();

  if (resetKey !== previousResetKey) {
    setPreviousResetKey(resetKey);
    setItems(initial);
    setPage(1);
    setFailed(false);
  }

  const showProgress = items.length < total || total > LISTING_PAGE_SIZE;
  const progress = total > 0 ? Math.min(100, Math.max(1, (items.length / total) * 100)) : 100;

  function handleLoadMore() {
    setFailed(false);
    startTransition(async () => {
      const next = await loadMoreProducts(
        { categories: state.categories, brands: state.brands, orderby: state.orderby, q: state.q, group: state.group, minPrice: state.minPrice, maxPrice: state.maxPrice, view: state.view },
        page + 1,
      );

      if (next.length === 0) {
        setFailed(true);
        return;
      }

      setItems((current) => {
        const seen = new Set(current.map((item) => item.id));
        return [...current, ...next.filter((item) => !seen.has(item.id))];
      });
      setPage((current) => current + 1);
    });
  }

  return (
    <>
      {state.view === "list" ? (
        <ul className="flex flex-col gap-[30px]">
          {items.map((product) => (
            <li key={product.id}>
              <ProductListItem product={product} />
            </li>
          ))}
        </ul>
      ) : (
        <ul
          className={
            state.view === "grid"
              ? "grid grid-cols-2 gap-y-[30px] md:grid-cols-3 lg:grid-cols-3 -mx-[7.5px] lg:-mx-[15px]"
              : "grid grid-cols-2 gap-y-[30px] md:grid-cols-3 lg:grid-cols-4 -mx-[7.5px] lg:-mx-[15px]"
          }
        >
          {items.map((product, index) => (
            <li key={product.id} className="min-w-0">
              {/* the first row or two is what the shopper sees first: the first two load at top priority, the rest stay lazy so they do not compete with them */}
              <ProductCard product={product} actions priority={index < 2 ? "high" : false} />
            </li>
          ))}
        </ul>
      )}

      {showProgress && (
        <div className="flex flex-col items-center">
          <p className="text-base text-navy">{viewedLabel(items.length, total)}</p>
          <div className="h-[2px] w-[300px] overflow-hidden bg-border">
            <div className="h-full bg-navy" style={{ width: `${progress}%` }} />
          </div>
          {items.length < total && (
            <>
              {failed && (
                <p role="alert" className="text-sm text-sale">
                  {LOAD_ERROR_LABEL}
                </p>
              )}
              <button
                type="button"
                onClick={handleLoadMore}
                disabled={isPending}
                aria-busy={isPending}
                className="mt-[30px] inline-flex h-[51px] min-w-[180px] items-center justify-center rounded-pill bg-navy px-[30px] py-[17px] text-base font-semibold text-white"
              >
                {/* the ring replaces the label inside the same button, so the button keeps its width and the page does not shift */}
                {isPending ? (
                  <>
                    <DotSpinner tone="light" size={24} />
                    <span className="sr-only">{LOADING_LABEL}</span>
                  </>
                ) : (
                  LOAD_MORE_LABEL
                )}
              </button>
            </>
          )}
        </div>
      )}
    </>
  );
}
