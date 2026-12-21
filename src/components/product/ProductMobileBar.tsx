import { Suspense } from "react";
import { SearchIcon } from "@/components/icons";
import { AccountLink, AccountLinkFallback } from "@/components/shell/AccountLink";
import { CartLink, CartLinkFallback } from "@/components/shell/CartLink";
import { IconButton } from "@/components/shell/IconButton";
import { strings } from "@/config/strings";
import { BackButton } from "./BackButton";

export function ProductMobileBar({ backHref }: { backHref: string }) {
  return (
    <div className="lg:hidden">
      <div className="fixed left-[15px] top-[12px] z-[55]">
        <BackButton fallbackHref={backHref} />
      </div>
      <div className="fixed right-[15px] top-[12px] z-[55] flex gap-[10px]">
        <div className="flex size-10 items-center justify-center rounded-pill bg-white [&>:not(dialog)]:size-10 [&>:not(dialog)]:flex [&>:not(dialog)]:items-center [&>:not(dialog)]:justify-center">
          <IconButton label={strings.iconSearch} icon={<SearchIcon className="h-6 w-6" />} />
        </div>
        <div className="flex size-10 items-center justify-center rounded-pill bg-white [&>:not(dialog)]:size-10 [&>:not(dialog)]:flex [&>:not(dialog)]:items-center [&>:not(dialog)]:justify-center">
          <Suspense fallback={<AccountLinkFallback />}>
            <AccountLink />
          </Suspense>
        </div>
        <div className="flex size-10 items-center justify-center rounded-pill bg-white [&>:not(dialog)]:size-10 [&>:not(dialog)]:flex [&>:not(dialog)]:items-center [&>:not(dialog)]:justify-center">
          <Suspense fallback={<CartLinkFallback />}>
            <CartLink />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
