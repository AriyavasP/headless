"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { HeaderSearchIcon } from "@/components/icons";
import { strings } from "@/config/strings";

export function SearchButton() {
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (!inputRef.current?.value.trim()) {
      event.preventDefault();
    }
  }

  return (
    <>
      <button
        type="button"
        aria-label={strings.iconSearch}
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="relative hidden h-10 w-10 items-center justify-center text-ink transition-colors duration-200 hover:text-sky focus-visible:text-sky lg:flex"
      >
        <HeaderSearchIcon className="h-[17px] w-[17px]" />
      </button>
      {open && (
        <div className="absolute inset-x-0 top-full z-40 border-b border-border bg-white">
          <div className="container-header py-3">
            <form
              action="/products/"
              method="get"
              role="search"
              onSubmit={handleSubmit}
              className="flex items-center gap-3"
            >
              <input
                ref={inputRef}
                type="text"
                name="q"
                placeholder="ค้นหาสินค้า..."
                maxLength={100}
                className="h-11 flex-1 rounded-pill border border-border bg-white px-5 text-sm text-navy placeholder:text-navy/50 focus:border-navy"
              />
              <button
                type="submit"
                className="h-11 rounded-pill bg-navy px-6 text-sm font-semibold text-white"
              >
                ค้นหา
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="ปิด"
                className="flex h-10 w-10 items-center justify-center text-navy"
              >
                <span aria-hidden="true" className="text-2xl leading-none">
                  ×
                </span>
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
