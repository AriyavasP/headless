'use client';

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { HeaderUserIcon } from "@/components/icons";
import { authStrings } from "@/config/strings";
import { subscribeShellState, getShellState, getServerShellState } from "@/lib/shellState";
import { AccountDrawer } from "./AccountDrawer";
import LoginModal from "@/app/login/LoginModal";

const linkClassName =
  "relative flex h-10 w-10 items-center justify-center text-ink transition-colors duration-200 hover:text-sky focus-visible:text-sky after:absolute after:-inset-0.5 after:content-[''] lg:after:hidden";

export function AccountLink() {
  const state = useSyncExternalStore(subscribeShellState, getShellState, getServerShellState);

  if (state === null) {
    return <AccountLinkFallback />;
  }

  if (state.user) {
    return (
      <AccountDrawer
        displayName={state.user.displayName}
        ariaLabel={authStrings.accountSignedIn}
        className={linkClassName}
      >
        <HeaderUserIcon className="h-4 w-4" />
      </AccountDrawer>
    );
  }

  return (
    <LoginModal
      ariaLabel={authStrings.accountSignIn}
      className={linkClassName}
    >
      <HeaderUserIcon className="h-4 w-4" />
    </LoginModal>
  );
}

export function AccountLinkFallback() {
  return (
    <Link
      href="/login/"
      aria-label={authStrings.accountSignIn}
      className={linkClassName}
    >
      <HeaderUserIcon className="h-4 w-4" />
    </Link>
  );
}
