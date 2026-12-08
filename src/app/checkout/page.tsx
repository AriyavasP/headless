import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CheckoutView } from "@/components/checkout/CheckoutView";
import { pageTitle } from "@/config/site";
import { getCart } from "@/lib/woocommerce/cart-session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: pageTitle("ชำระเงิน", 1),
};

export default async function CheckoutPage() {
  const result = await getCart();

  if (result.status === "ok" && result.cart.items.length > 0) {
    return <CheckoutView cart={result.cart} />;
  }

  redirect("/cart/");
}
