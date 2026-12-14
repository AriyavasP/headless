import { authStrings } from "@/config/strings";

export const accountTabs = [
  { href: "/account/", label: authStrings.tabAccount, match: "/account", icon: "grid" },
  { href: "/account/orders/", label: authStrings.tabOrders, match: "/account/orders", icon: "bag" },
  { href: "/account/wishlist/", label: authStrings.tabWishlist, match: "/account/wishlist", icon: "heart" },
  { href: "/account/coupons/", label: authStrings.tabCoupons, match: "/account/coupons", icon: "gift" },
] as const;

export const accountSidebar = [
  { href: "/account/", label: authStrings.menuDashboard },
  { href: "/account/orders/", label: authStrings.menuOrders },
  { href: "/account/wishlist/", label: authStrings.menuWishlist },
  { href: "/account/coupons/", label: authStrings.menuCoupons },
  { href: "/account/addresses/", label: authStrings.menuAddresses },
  { href: "/account/details/", label: authStrings.menuAccountDetails },
];

export function activeTabIndex(path: string): number {
  const normalised = path.replace(/\/+$/, "") || "/";
  const found = accountTabs.findIndex((tab, i) => i > 0 && normalised.startsWith(tab.match));
  return found === -1 ? 0 : found;
}
