import { redirect } from "next/navigation";
import { PaymentStatusPoller } from "@/components/checkout/PaymentStatusPoller";
import { parseOrderParam } from "@/lib/checkout/order-access";
import { readOrderKey } from "@/lib/checkout/order-access-server";
import { confirmPaymentRequest } from "@/lib/woocommerce/omise-backend";

export const dynamic = "force-dynamic";

const PM_VALUES = ["omise", "omise_promptpay", "omise_truemoney", "omise_rabbit_linepay"];

type CheckoutReturnPageProps = {
  searchParams: Promise<{
    order?: string | string[];
    pm?: string | string[];
  }>;
};

function readPm(pm?: string | string[]): string {
  return typeof pm === "string" && PM_VALUES.includes(pm) ? pm : "omise";
}

function PaymentCheckingCard({ order }: { order: number }) {
  return (
    <main className="container-home pt-[60px] pb-[80px]">
      <div className="max-w-[560px] mx-auto rounded-[20px] border border-border bg-white px-6 py-10 text-center">
        <h1 className="font-head text-[28px] font-semibold text-navy">
          กำลังตรวจสอบการชำระเงิน
        </h1>
        <PaymentStatusPoller order={order} />
      </div>
    </main>
  );
}

export default async function CheckoutReturnPage({ searchParams }: CheckoutReturnPageProps) {
  const params = await searchParams;
  const order = parseOrderParam(params.order);

  if (order === null) {
    redirect("/cart/");
  }

  const key = await readOrderKey(order);

  if (!key) {
    redirect("/cart/");
  }

  const pm = readPm(params.pm);
  const result = await confirmPaymentRequest(order, key);

  if (result.ok) {
    if (result.status === "paid") {
      redirect(`/checkout/pay/?order=${order}&pm=${pm}`);
    }

    if (result.status === "failed") {
      redirect("/checkout/?payment=failed");
    }
  } else if (result.code === "not_found") {
    redirect("/cart/");
  }

  return <PaymentCheckingCard order={order} />;
}
