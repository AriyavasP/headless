"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

type NavLinkProps = { href: string; className?: string; children: ReactNode };

export function NavLink({ href, className = "", children }: NavLinkProps) {
  const current = usePathname() === href;
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={current ? `${className} underline` : className}
    >
      {children}
    </Link>
  );
}
