import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CheckoutView } from "@/components/checkout/CheckoutView";
import { pageTitle } from "@/config/site";
import { getCheckoutAddresses, getProfile, type SavedCheckoutAddress } from "@/lib/account/data";
import { getCurrentUser } from "@/lib/auth/auth-session";
import { getCart } from "@/lib/woocommerce/cart-session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: pageTitle("ชำระเงิน", 1),
};

const OMISE_PUBLIC_KEY_PATTERN = /^pkey_(test_)?[A-Za-z0-9]+$/;

type CheckoutPageProps = {
  searchParams: Promise<{
    payment?: string | string[];
  }>;
};

export default async function CheckoutPage({ searchParams }: CheckoutPageProps) {
  const user = await getCurrentUser();
  const signedIn = user.status === "signed-in";

  let savedAddresses: SavedCheckoutAddress[] = [];
  let accountEmail = "";
  if (signedIn) {
    try {
      savedAddresses = await getCheckoutAddresses();
    } catch {
      savedAddresses = [];
    }
    if (user.status === "signed-in") {
      try {
        accountEmail = (await getProfile(user.user.displayName)).email;
      } catch {
        accountEmail = "";
      }
    }
  }

  const params = await searchParams;
  const paymentFailed = params.payment === "failed";
  const result = await getCart();

  if (result.status === "ok" && result.cart.items.length > 0) {
    const publicKey = process.env.OMISE_PUBLIC_KEY;
    const omisePublicKey =
      publicKey && OMISE_PUBLIC_KEY_PATTERN.test(publicKey) ? publicKey : undefined;

    return (
      <CheckoutView
        cart={result.cart}
        savedAddresses={savedAddresses}
        signedIn={signedIn}
        accountEmail={accountEmail}
        omisePublicKey={omisePublicKey}
        paymentFailed={paymentFailed}
      />
    );
  }

  redirect("/cart/");
}
