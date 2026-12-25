import { authStrings } from "@/config/strings";

export const accountSidebar = [
  { href: "/account/", label: authStrings.menuDashboard },
  { href: "/account/orders/", label: authStrings.menuOrders },
  { href: "/account/wishlist/", label: authStrings.menuWishlist },
  { href: "/account/coupons/", label: authStrings.menuCoupons },
  { href: "/account/addresses/", label: authStrings.menuAddresses },
  { href: "/account/details/", label: authStrings.menuAccountDetails },
];
