"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { CloseIcon } from "@/components/icons";
import { authStrings } from "@/config/strings";
import { logout } from "@/app/login/actions";

type Props = {
  displayName: string;
  ariaLabel: string;
  className: string;
  children: ReactNode;
};

const items = [
  { href: "/account/", label: authStrings.menuDashboard },
  { href: "/account/orders/", label: authStrings.menuOrders },
  { href: "/account/wishlist/", label: authStrings.menuWishlist },
  { href: "/account/coupons/", label: authStrings.menuCoupons },
  { href: "/account/addresses/", label: authStrings.menuAddresses },
  { href: "/account/details/", label: authStrings.menuAccountDetails },
];

const itemClass = "block py-2 text-[18px] leading-[1.4] text-navy transition-colors hover:text-sky";

export function AccountDrawer({ displayName, ariaLabel, className, children }: Props) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();

  useEffect(() => setMounted(true), []);
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className={className}
      >
        {children}
      </button>
      {mounted &&
        createPortal(
          <div data-open={open} className="group/account">
            <div
              aria-hidden="true"
              onClick={close}
              className="fixed inset-0 z-[60] bg-black/50 opacity-0 transition-opacity duration-300 motion-reduce:transition-none group-data-[open=false]/account:pointer-events-none group-data-[open=true]/account:opacity-100"
            />
            <div
              role="dialog"
              aria-modal="true"
              aria-label={authStrings.accountTitle}
              inert={!open}
              className="fixed top-0 right-0 z-[61] flex h-dvh w-full max-w-[480px] translate-x-full flex-col bg-white px-[30px] py-5 transition-transform duration-[600ms] ease-[cubic-bezier(0.7,0,0.2,1)] motion-reduce:transition-none group-data-[open=true]/account:translate-x-0"
            >
              <div className="flex items-center justify-between border-b border-border pb-4">
                <div className="flex items-center gap-3">
                  <span aria-hidden="true" className="size-6 rounded-full bg-border" />
                  <h2 className="font-head text-[20px] font-semibold text-navy">{displayName}</h2>
                </div>
                <button ref={closeRef} type="button" onClick={close} aria-label={authStrings.menuClose} className="-mr-3 flex size-11 items-center justify-center text-navy">
                  <CloseIcon className="h-5 w-5" />
                </button>
              </div>
              <nav className="mt-8 flex flex-col gap-1">
                {items.map((item) => (
                  <Link key={item.label} href={item.href} onClick={close} className={itemClass}>
                    {item.label}
                  </Link>
                ))}
                <form action={logout}>
                  <button type="submit" className={`${itemClass} w-full text-left`}>
                    {authStrings.logout}
                  </button>
                </form>
              </nav>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
