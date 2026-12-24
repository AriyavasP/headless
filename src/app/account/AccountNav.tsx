"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { accountSidebar, accountTabs, activeTabIndex } from "./nav";

const norm = (p: string) => p.replace(/\/+$/, "") || "/";

// module-level store for pending navigation highlight
let pendingNavigation: { href: string; from: string } | null = null;
const listeners = new Set<() => void>();

function subscribe(callback: () => void) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

function getSnapshot() {
  return pendingNavigation;
}

function getServerSnapshot() {
  return null;
}

function setPendingNavigation(value: { href: string; from: string } | null) {
  pendingNavigation = value;
  listeners.forEach((listener) => listener());
}

function clearPendingNavigation() {
  setPendingNavigation(null);
}

function startPending(pathname: string, href: string) {
  const normalizedHref = norm(href);
  const normalizedPath = norm(pathname);
  if (normalizedHref === normalizedPath) return;
  setPendingNavigation({ href, from: pathname });
}

function usePendingPath(pathname: string): string {
  const pending = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const effectivePath = pending && pathname === pending.from ? pending.href : pathname;

  useEffect(() => {
    if (pending && pathname !== pending.from) {
      clearPendingNavigation();
    }
  }, [pathname, pending]);

  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => {
      if (pending && pathname === pending.from) {
        clearPendingNavigation();
      }
    }, 15000);
    return () => clearTimeout(timer);
  }, [pending, pathname]);

  return effectivePath;
}

function Icon({ name }: { name: string }) {
  const paths: Record<string, string> = {
    grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
    bag: "M6 8h12l1 12H5zM9 8V6a3 3 0 0 1 6 0v2",
    heart: "M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.5A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z",
    gift: "M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-3 0-4-3-2-3.5S12 7 12 7zM12 7c3 0 4-3 2-3.5S12 7 12 7z",
  };
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}

export function AccountTabs() {
  const pathname = usePathname();
  const effectivePath = usePendingPath(pathname);

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    startPending(pathname, href);
  };

  // the "my account" tab covers every /account page except orders and coupons
  const current = activeTabIndex(effectivePath);
  return (
    <ul className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4 lg:gap-4">
      {accountTabs.map((t, i) => {
        const on = i === current;
        return (
          <li key={t.href}>
            <Link
              href={t.href}
              onClick={(e) => handleNavClick(e, t.href)}
              aria-current={on ? "page" : undefined}
              className={`flex h-full min-h-[92px] sm:min-h-[104px] flex-col justify-between rounded-[16px] p-3 sm:p-4 lg:h-[112px] ${on ? "bg-navy text-white shadow-lg" : "bg-page text-navy"}`}
            >
              <span className={`flex size-[46px] items-center justify-center rounded-[12px] ${on ? "bg-sky text-navy" : "bg-navy text-white"}`}>
                <Icon name={t.icon} />
              </span>
              <span className="flex items-center justify-between gap-1 font-head text-[16px] font-semibold leading-tight sm:text-[18px]">
                {t.label}
                <span aria-hidden="true">›</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function AccountSidebar() {
  const pathname = usePathname();
  const effectivePath = usePendingPath(pathname);
  const path = norm(effectivePath);

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    startPending(pathname, href);
  };

  return (
    <nav aria-label="account" className="rounded-[16px] border border-border bg-white py-3 sm:py-6">
      <ul className="flex flex-col">
        {accountSidebar.map((l) => {
          const base = norm(l.href);
          // sub pages such as /account/orders/123 keep their section active; the dashboard stays exact
          const on = base === path || (base !== "/account" && path.startsWith(`${base}/`));
          return (
            <li key={l.href}>
              <Link
                href={l.href}
                onClick={(e) => handleNavClick(e, l.href)}
                aria-current={on ? "page" : undefined}
                className={`block border-l-2 px-5 py-2.5 text-[16px] sm:px-8 sm:py-3 sm:text-[18px] text-navy ${on ? "border-navy" : "border-transparent hover:text-sky"}`}
              >
                {l.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
