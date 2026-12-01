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
    <header className="relative border-b border-border bg-white">
      <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-2 px-4 py-3 max-[359px]:gap-0 max-[359px]:px-1">
        <div className="flex items-center gap-1 max-[359px]:gap-0">
          <MobileMenu items={menuItems} />
          <Logo />
        </div>
        <nav className="hidden items-center gap-6 lg:flex">
          {menuItems.map((item) => (
            <NavLink key={item.href} href={item.href} className="font-medium text-navy">
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-1 max-[359px]:gap-0">
          <IconButton label={strings.iconSearch} icon={<SearchIcon className={iconClass} />} />
          <IconButton label={strings.iconAccount} icon={<UserIcon className={iconClass} />} />
          <IconButton label={strings.iconWishlist} icon={<HeartIcon className={iconClass} />} badge="0" />
          <IconButton label={strings.iconCart} icon={<BagIcon className={iconClass} />} badge="0" />
        </div>
      </div>
    </header>
  );
}
