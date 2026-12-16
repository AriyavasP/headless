import { Suspense } from "react";
import { menuItems } from "@/config/menu";
import { AccountLink, AccountLinkFallback } from "./AccountLink";
import { CartLink, CartLinkFallback } from "./CartLink";
import { HeaderSwitch } from "./HeaderSwitch";
import { Logo } from "./Logo";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { MobileMenu } from "./MobileMenu";
import { NavLink } from "./NavLink";
import { SearchButton } from "./SearchButton";
import { StickyHeader } from "./StickyHeader";
import { WishlistLink } from "./WishlistLink";

export function Header() {
  return (
    <HeaderSwitch>
      <StickyHeader>
        <div className="container-header grid h-[63px] grid-cols-[73px_1fr_85px] items-center gap-x-[10px] max-lg:has-[[data-notification-bell]]:grid-cols-[40px_1fr_130px] lg:h-[70px] lg:grid-cols-[1fr_auto_1fr] lg:gap-x-0">
          <div className="justify-self-start xl:hidden">
            <MobileMenu items={menuItems} />
          </div>
          <Logo />
          <nav className="hidden items-center gap-[22px] justify-self-center xl:flex min-[1360px]:gap-[34px]">
            {menuItems.map((item) => (
              <NavLink key={item.href} href={item.href}>
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center justify-self-end gap-[5px]">
            <SearchButton />
            <NotificationBell />
            <Suspense fallback={<AccountLinkFallback />}>
              <AccountLink />
            </Suspense>
            <WishlistLink />
            <Suspense fallback={<CartLinkFallback />}>
              <CartLink />
            </Suspense>
          </div>
        </div>
      </StickyHeader>
    </HeaderSwitch>
  );
}
