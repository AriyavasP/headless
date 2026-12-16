"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { HeaderSearchIcon } from "@/components/icons";

interface SearchItem {
  id: number;
  slug: string;
  name: string;
  image: string | null;
  price: string;
  regularPrice: string | null;
}

interface SearchResponse {
  items: SearchItem[];
  total: number;
}

export function SpotlightSearch({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const queryRef = useRef("");

  const [query, setQuery] = useState("");
  const [items, setItems] = useState<SearchItem[] | null>(null);
  const [total, setTotal] = useState(0);
  const [resultsQuery, setResultsQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const trimmedQuery = query.trim();
  const showPanel = trimmedQuery.length >= 2;
  const pending = showPanel && !error && resultsQuery !== trimmedQuery;

  const rowCount = items ? items.length + 1 : 1;
  const lastRowIndex = items ? items.length : 0;

  const resetActive = useCallback(() => {
    setActiveIndex(0);
  }, []);

  useEffect(() => {
    resetActive();
  }, [trimmedQuery, items, resetActive]);

  useEffect(() => {
    setError(false);
  }, [trimmedQuery]);

  useEffect(() => {
    queryRef.current = trimmedQuery;
  }, [trimmedQuery]);

  useEffect(() => {
    if (!open) return;

    const dialog = dialogRef.current;
    if (!dialog) return;

    dialog.showModal();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusTimer = setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 0);

    const handleCancel = (event: Event) => {
      event.preventDefault();
      onClose();
    };
    dialog.addEventListener("cancel", handleCancel);

    return () => {
      clearTimeout(focusTimer);
      dialog.removeEventListener("cancel", handleCancel);
      document.body.style.overflow = previousOverflow;
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      dialog.close();
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;

    if (!showPanel) {
      setItems(null);
      setTotal(0);
      setResultsQuery("");
      setError(false);
      setLoading(false);
      return;
    }

    if (resultsQuery === trimmedQuery && !error) {
      setLoading(false);
      return;
    }

    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);

    debounceTimerRef.current = setTimeout(() => {
      const currentQuery = trimmedQuery;
      queryRef.current = currentQuery;

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setLoading(true);
      setError(false);

      fetch(`/api/search/?q=${encodeURIComponent(currentQuery)}`, {
        signal: controller.signal,
      })
        .then((res) => {
          if (!res.ok) throw new Error("bad status");
          return res.json() as Promise<SearchResponse>;
        })
        .then((data) => {
          if (queryRef.current !== currentQuery) return;
          setItems(data.items);
          setTotal(data.total);
          setResultsQuery(currentQuery);
          setLoading(false);
        })
        .catch((err) => {
          if (err.name === "AbortError") return;
          if (queryRef.current !== currentQuery) return;
          setItems(null);
          setTotal(0);
          setResultsQuery("");
          setError(true);
          setLoading(false);
        });
    }, 600);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
    };
  }, [open, trimmedQuery, showPanel]);

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (!showPanel) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % rowCount);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => (prev - 1 + rowCount) % rowCount);
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (rowCount === 0) return;
      const isStale = resultsQuery !== trimmedQuery;
      if (isStale || activeIndex === lastRowIndex) {
        router.push(`/products/?q=${encodeURIComponent(trimmedQuery)}`);
      } else if (items && activeIndex < items.length) {
        router.push(`/product/${items[activeIndex].slug}/`);
      }
      onClose();
    }
  };

  useEffect(() => {
    if (!open || rowCount === 0) return;
    const activeElement = document.getElementById(`search-option-${activeIndex}`);
    activeElement?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open, rowCount]);

  const handleMouseEnter = (index: number) => {
    setActiveIndex(index);
  };

  const handleRowClick = () => {
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-label="ค้นหาสินค้า"
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
      className="mx-auto mt-[14vh] mb-auto w-[min(640px,calc(100vw-32px))] max-w-none overflow-visible border-0 bg-transparent p-0 text-navy backdrop:bg-black/25 backdrop:backdrop-blur-sm"
    >
      <div className="relative">
        <HeaderSearchIcon className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="ค้นหาสินค้า..."
          maxLength={100}
          autoComplete="off"
          role="combobox"
          aria-expanded={showPanel}
          aria-controls="search-results-list"
          aria-activedescendant={
            items && items.length > 0 ? `search-option-${activeIndex}` : undefined
          }
          aria-autocomplete="list"
          className="h-[60px] w-full rounded-pill border border-border bg-white/90 pl-14 pr-16 text-[18px] text-navy backdrop-blur-xl placeholder:text-muted"
        />
        <button
          type="button"
          onClick={onClose}
          aria-label="ปิด"
          className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-sm font-medium text-muted transition-colors hover:bg-navy/8"
        >
          esc
        </button>
      </div>

      {showPanel && (
        <div className="mt-2 overflow-hidden rounded-[20px] border border-border bg-white/90 p-2 backdrop-blur-xl">
          <div className="max-h-[min(470px,60vh)] overflow-y-auto" id="search-results-list">
            {pending && (items === null || items.length === 0) && (
              <div className="space-y-2 p-2">
                <div className="text-sm text-muted">กำลังค้นหา...</div>
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex animate-pulse items-center gap-3 rounded-[12px] px-3 py-2">
                    <div className="h-12 w-12 rounded-lg bg-navy/8" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 w-3/4 rounded bg-navy/8" />
                      <div className="h-3 w-1/4 rounded bg-navy/8" />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {!pending && error && (
              <div className="p-4 text-sm text-muted">
                ค้นหาไม่สำเร็จ ลองใหม่อีกครั้ง
              </div>
            )}

            {!pending && !error && resultsQuery === trimmedQuery && items && items.length === 0 && (
              <div className="p-4 text-sm text-muted">
                ไม่พบสินค้าสำหรับ &quot;{trimmedQuery}&quot;
              </div>
            )}

            {pending && items && items.length > 0 && (
              <div className="text-sm text-muted px-3 py-2">กำลังค้นหา...</div>
            )}

            {items && items.length > 0 && (
              <ul role="listbox" aria-label="ผลการค้นหา">
                {items.map((item, index) => (
                  <li
                    key={item.id}
                    role="option"
                    aria-selected={index === activeIndex}
                    id={`search-option-${index}`}
                    onMouseEnter={() => handleMouseEnter(index)}
                    className={`flex min-h-[64px] items-center gap-3 rounded-[12px] px-3 py-2 ${
                      index === activeIndex ? "bg-navy/8" : ""
                    }`}
                  >
                    <Link
                      href={`/product/${item.slug}/`}
                      onClick={handleRowClick}
                      className="flex w-full items-center gap-3"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.image ?? "/mock/placeholder.svg"}
                        alt=""
                        className="h-12 w-12 rounded-lg object-contain"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="line-clamp-1 text-[15px] font-medium text-navy">
                          {item.name}
                        </div>
                        <div className="flex items-baseline gap-2">
                          <span className="text-sm font-semibold text-sale">
                            {item.price}
                          </span>
                          {item.regularPrice && (
                            <span className="text-sm text-muted line-through">
                              {item.regularPrice}
                            </span>
                          )}
                        </div>
                      </div>
                    </Link>
                  </li>
                ))}
                <li
                  role="option"
                  aria-selected={activeIndex === lastRowIndex}
                  id={`search-option-${lastRowIndex}`}
                  onMouseEnter={() => handleMouseEnter(lastRowIndex)}
                  className={`flex min-h-[64px] items-center rounded-[12px] px-3 py-2 ${
                    activeIndex === lastRowIndex ? "bg-navy/8" : ""
                  }`}
                >
                  <Link
                    href={`/products/?q=${encodeURIComponent(trimmedQuery)}`}
                    onClick={handleRowClick}
                    className="flex w-full items-center text-sm text-navy"
                  >
                    ดูผลการค้นหาทั้งหมดสำหรับ &quot;{trimmedQuery}&quot;
                    {resultsQuery === trimmedQuery && total > 0 && (
                      <span className="ml-1 text-muted">({total} รายการ)</span>
                    )}
                  </Link>
                </li>
              </ul>
            )}
          </div>
        </div>
      )}
    </dialog>
  );
}
