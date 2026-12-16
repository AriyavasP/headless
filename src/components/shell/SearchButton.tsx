"use client";

import { useCallback, useEffect, useState } from "react";
import { HeaderSearchIcon } from "@/components/icons";
import { strings } from "@/config/strings";
import { SpotlightSearch } from "@/components/shell/SpotlightSearch";

export function SearchButton() {
  const [open, setOpen] = useState(false);

  const handleClose = useCallback(() => {
    setOpen(false);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.code === "KeyK") {
        event.preventDefault();
        if (event.repeat) return;
        if (open) {
          handleClose();
        } else {
          const otherDialogOpen = document.querySelector("dialog[open]");
          if (!otherDialogOpen) {
            setOpen(true);
          }
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, handleClose]);

  return (
    <>
      <button
        type="button"
        aria-label={strings.iconSearch}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((current) => !current)}
        className="relative hidden h-10 w-10 items-center justify-center text-ink transition-colors duration-200 hover:text-sky focus-visible:text-sky lg:flex"
      >
        <HeaderSearchIcon className="h-[17px] w-[17px]" />
      </button>
      <SpotlightSearch open={open} onClose={handleClose} />
    </>
  );
}
