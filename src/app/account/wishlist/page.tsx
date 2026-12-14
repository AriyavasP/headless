import type { Metadata } from "next";
import { WishlistView } from "@/components/wishlist/WishlistView";
import { pageTitle } from "@/config/site";
import { authStrings } from "@/config/strings";

export const metadata: Metadata = { title: pageTitle(authStrings.tabWishlist, 1) };

export default function AccountWishlistPage() {
  return <WishlistView />;
}
