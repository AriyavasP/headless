import Link from "next/link";
import { redirect } from "next/navigation";
import { PaymentStatusPoller } from "@/components/checkout/PaymentStatusPoller";
import { QrCountdown } from "@/components/checkout/QrCountdown";
import { formatMoney } from "@/lib/money";
import { confirmPaymentRequest } from "@/lib/woocommerce/omise-backend";
import type { Money } from "@/lib/woocommerce/types";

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
      const total: Money = {
        amount: result.totalMinor,
        currency: "THB",
        minorUnit: 2,
      };

      return (
        <main className="container-home pt-[40px] pb-[80px]">
          <div className="mx-auto max-w-[960px]">
            <section className="rounded-[8px] border border-border bg-white p-6 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-navy text-white">
                <svg
                  aria-hidden="true"
                  className="h-8 w-8"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h1 className="mt-5 font-head text-[28px] font-semibold leading-tight text-navy">
                ได้รับรายการสั่งซื้อเรียบร้อยแล้ว ขอบคุณค่ะ
              </h1>
              <p className="mx-auto mt-4 max-w-[760px] text-base leading-7 text-body">
                ได้รับคำสั่งซื้อเรียบร้อยแล้ว ขอบคุณที่ไว้วางใจ 1577shop นะคะ 🙏 กรุณาชำระเงินด้วยการสแกน QR ด้านล่าง ร้านค้าจะดำเนินการจัดส่งสินค้าภายใน 3-5 วันทำการ หากมีข้อสงสัยเพิ่มเติม สามารถติดต่อ Line: @1577shop ได้เลยค่ะ
              </p>
            </section>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {result.orderNumber !== "" ? (
                <div className="rounded-[8px] border border-border bg-white p-4">
                  <p className="text-sm text-muted">เลขที่คำสั่งซื้อ:</p>
                  <p className="mt-1 text-base font-semibold text-navy">
                    #{result.orderNumber}
                  </p>
                </div>
              ) : null}
              {result.totalMinor !== 0 ? (
                <div className="rounded-[8px] border border-border bg-white p-4">
                  <p className="text-sm text-muted">รวมทั้งหมด:</p>
                  <p className="mt-1 text-base font-semibold text-navy">
                    {formatMoney(total)}
                  </p>
                </div>
              ) : null}
              <div className="rounded-[8px] border border-border bg-white p-4">
                <p className="text-sm text-muted">วิธีการชำระเงิน:</p>
                <p className="mt-1 text-base font-semibold text-navy">
                  จ่ายด้วย PromptPay
                </p>
              </div>
            </div>

            <section className="mt-4 rounded-[8px] border border-border bg-white p-6 text-center">
              <h2 className="font-head text-[22px] font-semibold text-navy">
                สแกน QR เพื่อชำระเงิน
              </h2>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={result.qrUrl}
                alt="QR พร้อมเพย์"
                width={240}
                height={240}
                className="mx-auto mt-6"
              />
              <div className="mt-4">
                <a
                  href={result.qrUrl}
                  download="qr_code.png"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center rounded-pill border border-navy px-6 py-2 text-sm font-semibold text-navy"
                >
                  ดาวน์โหลด QR
                </a>
              </div>
              <QrCountdown expiresAt={result.expiresAt} />
              <PaymentStatusPoller order={order} orderKey={key} />
              <div className="mt-6 rounded-[8px] bg-page p-4 text-left text-[14px]">
                <p className="font-semibold text-navy">วิธีการชำระเงิน:</p>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-body">
                  <li>ดาวน์โหลด QR code หรือเปิดแอปธนาคารที่คุณใช้เพื่อสแกน</li>
                  <li>ตรวจสอบรายละเอียดการชำระเงินให้ถูกต้อง</li>
                  <li>นำภาพ QR code เข้าแอปธนาคารหรือสแกน QR code ด้วยแอปธนาคารเพื่อชำระเงิน</li>
                  <li>หน้านี้จะอัปเดตอัตโนมัติเมื่อชำระเงินสำเร็จ</li>
                </ol>
              </div>
            </section>

            <div className="mt-6 text-center">
              <Link
                href="/"
                className="inline-flex items-center justify-center rounded-pill bg-navy px-8 py-3 font-head text-base font-semibold text-white"
              >
                กลับหน้าหลัก
              </Link>
            </div>
          </div>
        </main>
      );
    }
  } else if (result.code === "not_found") {
    redirect("/cart/");
  }

  return <PaymentCheckingCard order={order} orderKey={key} />;
}
