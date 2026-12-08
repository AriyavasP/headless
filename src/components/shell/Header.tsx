import { Suspense } from "react";
import { menuItems } from "@/config/menu";
import { AccountLink, AccountLinkFallback } from "./AccountLink";
import { CartLink, CartLinkFallback } from "./CartLink";
import { Logo } from "./Logo";
import { MobileMenu } from "./MobileMenu";
import { NavLink } from "./NavLink";
import { SearchButton } from "./SearchButton";
import { StickyHeader } from "./StickyHeader";
import { WishlistLink } from "./WishlistLink";

export function Header() {
  return (
    <StickyHeader>
      <div className="container-header grid h-16 grid-cols-[1fr_auto_1fr] items-center lg:h-[70px]">
        <div className="justify-self-start lg:hidden">
          <MobileMenu items={menuItems} />
        </div>
        <Logo />
        <nav className="hidden items-center gap-[34px] justify-self-center lg:flex">
          {menuItems.map((item) => (
            <NavLink key={item.href} href={item.href}>
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center justify-self-end">
          <SearchButton />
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
  );
}
