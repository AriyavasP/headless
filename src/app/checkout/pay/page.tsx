import { redirect } from "next/navigation";
import { PaymentStatusPoller } from "@/components/checkout/PaymentStatusPoller";
import { confirmPaymentRequest } from "@/lib/woocommerce/omise-backend";

export const dynamic = "force-dynamic";

const ORDER_KEY_PATTERN = /^wc_order_[A-Za-z0-9]{6,40}$/;

type CheckoutPayPageProps = {
  searchParams: Promise<{
    order?: string | string[];
    key?: string | string[];
  }>;
};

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

export default async function CheckoutPayPage({ searchParams }: CheckoutPayPageProps) {
  const paymentParams = readPaymentParams(await searchParams);

  if (!paymentParams) {
    redirect("/cart/");
  }

  const { order, key } = paymentParams;
  const result = await confirmPaymentRequest(order, key);

  if (result.ok) {
    if (result.status === "paid") {
      redirect(`/checkout/success/?order=${order}&pm=omise`);
    }

    if (result.status === "failed") {
      redirect("/checkout/?payment=failed");
    }

    if (result.status === "pending" && result.qrUrl !== "") {
      return (
        <main className="container-home pt-[60px] pb-[80px]">
          <div className="max-w-[560px] mx-auto rounded-[20px] border border-border bg-white px-6 py-10 text-center">
            <h1 className="font-head text-[28px] font-semibold text-navy">
              สแกนเพื่อชำระเงินด้วยพร้อมเพย์
            </h1>
            {result.orderNumber !== "" ? (
              <p className="mt-3 text-base font-semibold text-navy">
                คำสั่งซื้อ #{result.orderNumber}
              </p>
            ) : null}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={result.qrUrl}
              alt="QR พร้อมเพย์"
              width={240}
              height={240}
              className="mx-auto mt-6"
            />
            <p className="mt-6 text-base leading-7 text-body">
              เปิดแอปธนาคาร เลือกสแกน QR แล้วชำระเงิน หน้านี้จะอัปเดตอัตโนมัติ
            </p>
            <PaymentStatusPoller order={order} orderKey={key} />
          </div>
        </main>
      );
    }
  } else if (result.code === "not_found") {
    redirect("/cart/");
  }

  return <PaymentCheckingCard order={order} orderKey={key} />;
}
