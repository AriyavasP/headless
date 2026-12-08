import { Suspense } from "react";
import { CartIcon, HeartIcon, SearchIcon } from "@/components/icons";
import { menuItems } from "@/config/menu";
import { strings } from "@/config/strings";
import { AccountLink, AccountLinkFallback } from "./AccountLink";
import { CartLink, CartLinkFallback } from "./CartLink";
import { IconButton } from "./IconButton";
import { Logo } from "./Logo";
import { MobileMenu } from "./MobileMenu";
import { NavLink } from "./NavLink";
import { StickyHeader } from "./StickyHeader";

const iconClass = "h-6 w-6";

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
          <IconButton hideBelowLg label={strings.iconSearch} icon={<SearchIcon className={iconClass} />} />
          <Suspense fallback={<AccountLinkFallback />}>
            <AccountLink />
          </Suspense>
          <IconButton hideBelowLg label={strings.iconWishlist} icon={<HeartIcon className={iconClass} />} badge="0" />
          <Suspense fallback={<CartLinkFallback />}>
            <CartLink />
          </Suspense>
        </div>
      </div>
    </StickyHeader>
  );
}
