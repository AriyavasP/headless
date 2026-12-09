"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { loadMoreProducts } from "@/app/products/actions";
import { LISTING_PAGE_SIZE, type ListingState } from "./listing-params";
import { ProductCard, type CardProduct } from "./ProductCard";
import { PriceView } from "./PriceView";

const PLACEHOLDER = "/mock/placeholder.svg";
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
        { categories: state.categories, brands: state.brands, orderby: state.orderby, q: state.q, group: state.group, minPrice: state.minPrice, maxPrice: state.maxPrice },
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
      {state.view === "grid" ? (
        <ul className="grid grid-cols-2 gap-y-[30px] md:grid-cols-3 lg:grid-cols-4 -mx-[7.5px] lg:-mx-[15px]">
          {items.map((product) => (
            <li key={product.id} className="min-w-0">
              <ProductCard product={product} actions />
            </li>
          ))}
        </ul>
      ) : (
        <ul className="flex flex-col gap-[30px]">
          {items.map((product) => {
            const image = product.images[0];

            return (
              <li key={product.id}>
                <Link href={`/product/${product.slug}/`} className="flex items-center gap-[20px]">
                  <img
                    src={image?.src ?? PLACEHOLDER}
                    alt={image?.alt && image.alt !== product.name ? image.alt : ""}
                    width={120}
                    height={120}
                    loading="lazy"
                    className="size-[120px] shrink-0 rounded-2xl bg-white object-cover"
                  />
                  <span className="flex min-w-0 flex-col gap-[8px]">
                    <span className="line-clamp-2 text-base font-semibold [overflow-wrap:anywhere]">{product.name}</span>
                    <PriceView product={product} />
                  </span>
                </Link>
              </li>
            );
          })}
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
                className="mt-[30px] inline-flex h-[51px] min-w-[180px] items-center justify-center rounded-pill bg-navy px-[30px] py-[17px] text-base font-semibold text-white"
              >
                {isPending ? LOADING_LABEL : LOAD_MORE_LABEL}
              </button>
            </>
          )}
        </div>
      )}
    </>
  );
}
