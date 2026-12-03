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
    <header className="sticky top-0 z-30 bg-page">
      <div className="container-page grid h-16 grid-cols-[1fr_auto_1fr] items-center nav:h-[70px]">
        <div className="justify-self-start nav:hidden">
          <MobileMenu items={menuItems} />
        </div>
        <div className="justify-self-start">
          <Logo />
        </div>
        <nav className="hidden items-center justify-self-center gap-[30px] nav:flex">
          {menuItems.map((item, index) => (
            <NavLink
              key={item.label}
              href={item.href}
              markCurrent={menuItems.findIndex((other) => other.href === item.href) === index}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center justify-self-end gap-[5px]">
          <IconButton hideBelowNav label={strings.iconSearch} icon={<SearchIcon className={iconClass} />} />
          <IconButton label={strings.iconAccount} icon={<UserIcon className={iconClass} />} />
          <IconButton hideBelowNav label={strings.iconWishlist} icon={<HeartIcon className={iconClass} />} badge="0" />
          <IconButton label={strings.iconCart} icon={<BagIcon className={iconClass} />} badge="0" />
        </div>
      </div>
    </header>
  );
}
