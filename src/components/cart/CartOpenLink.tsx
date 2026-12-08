"use client";

import Link from "next/link";
import type { ComponentProps, MouseEvent } from "react";
import { openDrawer } from "./cartDrawerStore";

/** The header cart icon: opens the drawer; a modified click or no JavaScript still goes to /cart/. */
export function CartOpenLink(props: ComponentProps<typeof Link>) {
  function onClick(e: MouseEvent<HTMLAnchorElement>) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    openDrawer();
  }
  return <Link {...props} onClick={onClick} />;
}
