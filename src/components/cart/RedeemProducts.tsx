"use client";

import { useRef, useState } from "react";

export type RedeemProduct = {
  id: number;
  name: string;
  imageSrc: string;
  imageAlt: string;
  price: string;
  regularPrice: string | null;
  inStock: boolean;
  inCart?: boolean;
  blocked?: boolean;
  note?: string | null;
};

export const redeemStrings = {
  heading: "แลกซื้อสินค้าราคาพิเศษ",
  add: "หยิบใส่ตะกร้า",
  adding: "กำลังเพิ่ม",
  outOfStock: "สินค้าหมด",
  inCart: "อยู่ในตะกร้าแล้ว",
  locked: "ยังไม่ถึงเกณฑ์",
  prev: "สไลด์ก่อนหน้า",
  next: "สไลด์ถัดไป",
};

type RedeemProductsProps = {
  products: RedeemProduct[];
  addingId: number | null;
  onAdd: (id: number) => void;
};

export function RedeemProducts({
  products,
  addingId,
  onAdd,
}: RedeemProductsProps) {
  const carouselRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  if (products.length === 0) {
    return null;
  }

  const getScrollBehavior = (): ScrollBehavior => {
    if (
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return "auto";
    }

    return "smooth";
  };

  const handleScroll = () => {
    const carousel = carouselRef.current;

    if (!carousel) {
      return;
    }

    const slideStep = carousel.clientWidth * 0.8333 + 15;

    if (slideStep <= 0) {
      return;
    }

    const nextIndex = Math.round(carousel.scrollLeft / slideStep);
    setActiveIndex(
      Math.max(0, Math.min(products.length - 1, nextIndex))
    );
  };

  const scrollToSlide = (index: number) => {
    const carousel = carouselRef.current;

    if (!carousel) {
      return;
    }

    const slideStep = carousel.clientWidth * 0.8333 + 15;
    const clampedIndex = Math.max(0, Math.min(products.length - 1, index));

    carousel.scrollTo({
      left: clampedIndex * slideStep,
      behavior: getScrollBehavior(),
    });
  };

  return (
    <section className="relative mt-[12px] border-t border-dashed border-slate-line pt-[12px]">
      <h2 className="text-[16px] font-bold text-navy">
        {redeemStrings.heading}
      </h2>

      <div className="relative mt-[10px]">
        <div
          ref={carouselRef}
          role="region"
          aria-roledescription="carousel"
          aria-label={redeemStrings.heading}
          onScroll={handleScroll}
          className="flex snap-x snap-mandatory gap-[15px] overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden motion-reduce:scroll-auto"
        >
          {products.map((product) => {
            const isAdding = addingId === product.id;
            const isOutOfStock = !product.inStock;
            const isInCart = Boolean(product.inCart);
            const isBlocked = Boolean(product.blocked);
            const isDisabled = isOutOfStock || isInCart || isBlocked || isAdding;
            const buttonLabel = isOutOfStock
              ? redeemStrings.outOfStock
              : isInCart
                ? redeemStrings.inCart
                : isBlocked
                  ? redeemStrings.locked
                  : isAdding
                    ? redeemStrings.adding
                    : redeemStrings.add;

            return (
              <div
                key={product.id}
                className="flex w-[83.33%] flex-none snap-start items-center gap-[15px] rounded-[10px] bg-page p-[8px]"
              >
                <div className="flex h-[75px] w-[75px] flex-shrink-0 items-center justify-center overflow-hidden rounded-[6px] bg-white">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={product.imageSrc}
                    alt={product.imageAlt}
                    width={75}
                    height={75}
                    loading="lazy"
                    className="h-[75px] w-[75px] object-contain"
                  />
                </div>

                <div className="flex w-full min-w-0 flex-col">
                  <p
                    className="block truncate text-[14px] font-semibold leading-[1.3]"
                    title={product.name}
                  >
                    {product.name}
                  </p>

                  <div className="mt-[4px] flex items-center justify-between gap-[10px]">
                    <div className="text-[14px] leading-[1.4]">
                      <span className="font-semibold text-sale">
                        {product.price}
                      </span>
                      {product.regularPrice !== null && (
                        <del className="ml-1 text-muted font-normal">
                          {product.regularPrice}
                        </del>
                      )}
                    </div>

                    <button
                      type="button"
                      aria-label={`${buttonLabel} ${product.name}`}
                      onClick={() => onAdd(product.id)}
                      disabled={isDisabled}
                      className={`shrink-0 rounded-[6px] bg-navy px-[12px] py-[5px] text-[12px] font-semibold leading-[1.4] text-white ${
                        isDisabled ? "opacity-50" : ""
                      }`}
                    >
                      {buttonLabel}
                    </button>
                  </div>

                  {product.note && (
                    <p className="mt-[4px] text-[12px] leading-[1.4] text-muted">
                      {product.note}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {activeIndex > 0 && (
          <button
            type="button"
            aria-label={redeemStrings.prev}
            onClick={() => scrollToSlide(activeIndex - 1)}
            className="absolute left-0 top-1/2 z-10 flex h-[30px] w-[30px] -translate-y-1/2 items-center justify-center rounded-full border border-slate-line bg-white text-navy"
          >
            <svg
              className="h-[12px] w-[12px]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
        )}

        {activeIndex < products.length - 1 && (
          <button
            type="button"
            aria-label={redeemStrings.next}
            onClick={() => scrollToSlide(activeIndex + 1)}
            className="absolute right-0 top-1/2 z-10 flex h-[30px] w-[30px] -translate-y-1/2 items-center justify-center rounded-full border border-slate-line bg-white text-navy"
          >
            <svg
              className="h-[12px] w-[12px]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
        )}
      </div>

      {products.length > 1 && (
        <div className="mt-[15px] flex items-center justify-center">
          {products.map((product, index) => (
            <button
              key={product.id}
              type="button"
              aria-label={`สไลด์ ${index + 1}`}
              onClick={() => scrollToSlide(index)}
              className="p-1.5"
            >
              <span
                className={`block rounded-full ${
                  activeIndex === index
                    ? "h-[8px] w-[8px] bg-navy"
                    : "h-[6px] w-[6px] bg-slate-edge"
                }`}
              />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

export default RedeemProducts;
