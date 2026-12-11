import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CheckoutView } from "@/components/checkout/CheckoutView";
import { pageTitle } from "@/config/site";
import { getCart } from "@/lib/woocommerce/cart-session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: pageTitle("ชำระเงิน", 1),
};

const OMISE_PUBLIC_KEY_PATTERN = /^pkey_(test_)?[A-Za-z0-9]+$/;

export default async function CheckoutPage() {
  const result = await getCart();

  if (result.status === "ok" && result.cart.items.length > 0) {
    const publicKey = process.env.OMISE_PUBLIC_KEY;
    const omisePublicKey =
      publicKey && OMISE_PUBLIC_KEY_PATTERN.test(publicKey) ? publicKey : undefined;

    return <CheckoutView cart={result.cart} omisePublicKey={omisePublicKey} />;
  }

  redirect("/cart/");
}
