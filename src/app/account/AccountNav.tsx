"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { accountSidebar, accountTabs, activeTabIndex } from "./nav";

const norm = (p: string) => p.replace(/\/+$/, "") || "/";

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
  // the "my account" tab covers every /account page except orders and coupons
  const current = activeTabIndex(usePathname());
  return (
    <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
      {accountTabs.map((t, i) => {
        const on = i === current;
        return (
          <li key={t.href}>
            <Link
              href={t.href}
              aria-current={on ? "page" : undefined}
              className={`flex h-full min-h-[120px] flex-col justify-between rounded-[16px] p-4 lg:h-[134px] ${on ? "bg-navy text-white shadow-lg" : "bg-page text-navy"}`}
            >
              <span className={`flex size-[55px] items-center justify-center rounded-[12px] ${on ? "bg-sky text-navy" : "bg-navy text-white"}`}>
                <Icon name={t.icon} />
              </span>
              <span className="flex items-center justify-between font-head text-[18px] font-semibold">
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
  const path = norm(usePathname());
  return (
    <nav aria-label="account" className="rounded-[16px] border border-border bg-white py-6">
      <ul className="flex flex-col">
        {accountSidebar.map((l) => {
          const on = norm(l.href) === path;
          return (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={on ? "page" : undefined}
                className={`block border-l-2 px-8 py-3.5 text-[18px] text-navy ${on ? "border-navy" : "border-transparent hover:text-sky"}`}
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
