import type { Metadata } from "next";
import { CartView } from "@/components/cart/CartView";
import { pageTitle } from "@/config/site";
import { cartStrings } from "@/config/strings";
import { getCart } from "@/lib/woocommerce/cart-session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: pageTitle(cartStrings.title, 1),
};

export default async function CartPage() {
  const result = await getCart();

  if (result.status === "ok") return <CartView cart={result.cart} />;
  if (result.status === "error") return <CartView cart={null} error />;
  return <CartView cart={null} />;
}
