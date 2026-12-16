"use client";

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { loadThaiAddresses, searchThaiAddresses, ThaiAddress, ThaiAddressField } from "@/lib/thai-address";

interface ThaiAddressSuggestProps {
  field: ThaiAddressField;
  value: string;
  onSelect: (a: ThaiAddress) => void;
  children: (
    inputProps: {
      onFocus: () => void;
      onKeyDown: (e: React.KeyboardEvent) => void;
      role: "combobox";
      "aria-expanded": boolean;
      "aria-controls": string;
      "aria-autocomplete": "list";
      "aria-activedescendant": string | undefined;
      autoComplete: "off";
    },
    onUserInput: () => void
  ) => React.ReactNode;
}

export function ThaiAddressSuggest({ field, value, onSelect, children }: ThaiAddressSuggestProps) {
  const [addresses, setAddresses] = useState<ThaiAddress[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [userHasTyped, setUserHasTyped] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();
  const optionIdPrefix = `${listboxId}-option-`;

  const loadData = useCallback(async () => {
    if (!isLoaded) {
      try {
        const data = await loadThaiAddresses();
        setAddresses(data);
        setIsLoaded(true);
      } catch {
        // loadThaiAddresses already handles errors and returns [], so this should not happen
      }
    }
  }, [isLoaded]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleBlur = (e: React.FocusEvent) => {
    if (!wrapperRef.current?.contains(e.relatedTarget as Node)) {
      setOpen(false);
    }
  };

  const results = useMemo(() => {
    if (!isLoaded) return [];
    return searchThaiAddresses(addresses, field, value);
  }, [isLoaded, addresses, field, value]);

  useEffect(() => {
    if (userHasTyped && results.length > 0) {
      setOpen(true);
      setHighlightedIndex(0);
    } else {
      setOpen(false);
    }
  }, [userHasTyped, value, results]);

  const handleSelect = (index: number) => {
    if (index >= 0 && index < results.length) {
      const selected = results[index];
      setOpen(false);
      setUserHasTyped(false);
      onSelect(selected);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!open) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev - 1 + results.length) % results.length);
    } else if (e.key === "Enter") {
      if (highlightedIndex >= 0) {
        e.preventDefault();
        handleSelect(highlightedIndex);
      }
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  const handleFocus = () => {
    loadData();
  };

  const handleUserInput = () => {
    setUserHasTyped(true);
  };

  const inputProps = {
    onFocus: handleFocus,
    onKeyDown: handleKeyDown,
    role: "combobox" as const,
    "aria-expanded": open,
    "aria-controls": listboxId,
    "aria-autocomplete": "list" as const,
    "aria-activedescendant": open && highlightedIndex >= 0 ? optionIdPrefix + highlightedIndex : undefined,
    autoComplete: "off" as const,
  };

  return (
    <div className="relative" ref={wrapperRef} onBlur={handleBlur}>
      {children(inputProps, handleUserInput)}
      {open && results.length > 0 && (
        <div
          id={listboxId}
          role="listbox"
          className="absolute left-0 right-0 top-full z-30 mt-1 max-h-[280px] overflow-y-auto rounded-[10px] border border-border bg-white py-1 text-left"
        >
          {results.map((addr, index) => (
            <div
              key={index}
              id={optionIdPrefix + index}
              role="option"
              aria-selected={index === highlightedIndex}
              className={`min-h-[44px] px-4 py-2 text-[14px] text-navy cursor-pointer ${
                index === highlightedIndex ? "bg-sky-soft" : ""
              }`}
              onMouseDown={(e) => {
                e.preventDefault();
                handleSelect(index);
              }}
            >
              {`${addr.subdistrict} » ${addr.district} » ${addr.province} » ${addr.postcode}`}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
