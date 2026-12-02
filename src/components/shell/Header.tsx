import { BagIcon, HeartIcon, SearchIcon, UserIcon } from "@/components/icons";
import { menuItems } from "@/config/menu";
import { strings } from "@/config/strings";
import { IconButton } from "./IconButton";
import { Logo } from "./Logo";
import { MobileMenu } from "./MobileMenu";
import { NavLink } from "./NavLink";

const iconClass = "h-6 w-6";

export function Header() {
  return (
    <header className="relative">
      <div className="container-page grid h-16 grid-cols-[1fr_auto_1fr] items-center lg:flex lg:h-[70px] lg:gap-10">
        <div className="justify-self-start lg:hidden">
          <MobileMenu items={menuItems} />
        </div>
        <Logo />
        <nav className="hidden items-center gap-6 lg:flex">
          {menuItems.map((item) => (
            <NavLink key={item.label} href={item.href}>
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center justify-self-end lg:ml-auto">
          <IconButton hideBelowLg label={strings.iconSearch} icon={<SearchIcon className={iconClass} />} />
          <IconButton label={strings.iconAccount} icon={<UserIcon className={iconClass} />} />
          <IconButton hideBelowLg label={strings.iconWishlist} icon={<HeartIcon className={iconClass} />} badge="0" />
          <IconButton label={strings.iconCart} icon={<BagIcon className={iconClass} />} badge="0" />
        </div>
      </div>
    </header>
  );
}
