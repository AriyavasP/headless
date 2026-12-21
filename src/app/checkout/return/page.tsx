import { redirect } from "next/navigation";
import { PaymentStatusPoller } from "@/components/checkout/PaymentStatusPoller";
import { confirmPaymentRequest } from "@/lib/woocommerce/omise-backend";

export const dynamic = "force-dynamic";

const ORDER_KEY_PATTERN = /^wc_order_[A-Za-z0-9]{6,40}$/;
const PM_VALUES = ["omise", "omise_promptpay", "omise_truemoney", "omise_rabbit_linepay"];

type CheckoutReturnPageProps = {
  searchParams: Promise<{
    order?: string | string[];
    key?: string | string[];
    pm?: string | string[];
  }>;
};

function readPm(pm?: string | string[]): string {
  return typeof pm === "string" && PM_VALUES.includes(pm) ? pm : "omise";
}

function readPaymentParams(params: {
  order?: string | string[];
  key?: string | string[];
}): { order: number; key: string } | null {
  const orderParam = typeof params.order === "string" ? params.order : "";
  const key = typeof params.key === "string" ? params.key : "";

  if (!/^\d+$/.test(orderParam) || !ORDER_KEY_PATTERN.test(key)) {
    return null;
  }

  const order = Number(orderParam);
  if (!Number.isSafeInteger(order) || order <= 0) {
    return null;
  }

  return { order, key };
}

function PaymentCheckingCard({ order, orderKey }: { order: number; orderKey: string }) {
  return (
    <main className="container-home pt-[60px] pb-[80px]">
      <div className="max-w-[560px] mx-auto rounded-[20px] border border-border bg-white px-6 py-10 text-center">
        <h1 className="font-head text-[28px] font-semibold text-navy">
          กำลังตรวจสอบการชำระเงิน
        </h1>
        <PaymentStatusPoller order={order} orderKey={orderKey} />
      </div>
    </main>
  );
}

export default async function CheckoutReturnPage({ searchParams }: CheckoutReturnPageProps) {
  const params = await searchParams;
  const paymentParams = readPaymentParams(params);

  if (!paymentParams) {
    redirect("/cart/");
  }

  const pm = readPm(params.pm);
  const { order, key } = paymentParams;
  const result = await confirmPaymentRequest(order, key);

  if (result.ok) {
    if (result.status === "paid") {
      redirect(`/checkout/pay/?order=${order}&key=${encodeURIComponent(key)}&pm=${pm}`);
    }

    if (result.status === "failed") {
      redirect("/checkout/?payment=failed");
    }
  } else if (result.code === "not_found") {
    redirect("/cart/");
  }

  return <PaymentCheckingCard order={order} orderKey={key} />;
}
