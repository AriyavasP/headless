import Link from "next/link";
import { redirect } from "next/navigation";
import ClearCartOnMount from "@/components/checkout/ClearCartOnMount";
import { PaymentStatusPoller } from "@/components/checkout/PaymentStatusPoller";
import { QrCountdown } from "@/components/checkout/QrCountdown";
import { formatMoney } from "@/lib/money";
import { confirmPaymentRequest } from "@/lib/woocommerce/omise-backend";
import type {
  PaymentOrderAddress,
  PaymentOrderDetail,
} from "@/lib/woocommerce/omise-backend";
import type { Money } from "@/lib/woocommerce/types";

export const dynamic = "force-dynamic";

const ORDER_KEY_PATTERN = /^wc_order_[A-Za-z0-9]{6,40}$/;

const ORDER_DATE_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "Asia/Bangkok",
});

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

function moneyFromMinor(amount: number): Money {
  return { amount, currency: "THB", minorUnit: 2 };
}

function formatOrderDate(value: string): string {
  if (value.trim() === "") {
    return "";
  }

  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) {
    return "";
  }

  return ORDER_DATE_FORMATTER.format(new Date(timestamp));
}

function shippingValue(order: PaymentOrderDetail): string {
  if (order.shippingTitle !== "") {
    return order.shippingTitle;
  }

  if (order.shippingMinor === 0) {
    return "จัดส่งฟรี";
  }

  return formatMoney(moneyFromMinor(order.shippingMinor));
}

function OverviewCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[10px] border border-border bg-white px-[18px] py-4">
      <p className="text-[12px] font-medium leading-[21px] text-slate">
        {label}
      </p>
      <p className="mt-[1px] text-[16px] font-bold leading-[21px] text-navy">
        {value}
      </p>
    </div>
  );
}

function OrderTotals({
  order,
  totalMinor,
}: {
  order: PaymentOrderDetail;
  totalMinor: number;
}) {
  return (
    <div className="w-full">
      <div className="grid grid-cols-[1fr_269px] px-[14px] pb-2 pt-3">
        <span className="text-right text-[16px] font-medium text-slate">
          รวม:
        </span>
        <span className="text-right text-[16px] font-semibold text-navy">
          {formatMoney(moneyFromMinor(order.subtotalMinor))}
        </span>
      </div>

      {order.discountMinor > 0 ? (
        <div className="grid grid-cols-[1fr_269px] px-[14px] py-2">
          <span className="text-right text-[16px] font-medium text-slate">
            ส่วนลด:
          </span>
          <span className="text-right text-[16px] font-semibold text-navy">
            {`-${formatMoney(moneyFromMinor(order.discountMinor))}`}
          </span>
        </div>
      ) : null}

      <div className="grid grid-cols-[1fr_269px] px-[14px] py-2">
        <span className="text-right text-[16px] font-medium text-slate">
          การจัดส่ง:
        </span>
        <span className="text-right text-[16px] font-semibold text-navy">
          {shippingValue(order)}
        </span>
      </div>

      <div className="grid grid-cols-[1fr_269px] px-[14px] py-2">
        <span className="text-right text-[16px] font-medium text-slate">
          วิธีการชำระเงิน:
        </span>
        <span className="text-right text-[16px] font-semibold text-navy">
          จ่ายด้วย PromptPay
        </span>
      </div>

      <div className="grid grid-cols-[1fr_269px] border-t border-slate-line px-[14px] py-[10px]">
        <span className="text-right text-[15px] font-bold text-navy">
          รวมทั้งหมด:
        </span>
        <span className="text-right text-[16px] font-bold text-navy">
          {formatMoney(moneyFromMinor(totalMinor))}
        </span>
      </div>
    </div>
  );
}

function AddressBlock({
  title,
  address,
}: {
  title: string;
  address: PaymentOrderAddress;
}) {
  return (
    <div>
      <h2 className="pb-[10px] text-[17px] font-bold leading-[22px] text-navy">
        {title}
      </h2>
      <div className="text-[16px] leading-[26px] text-slate-ink">
        {address.name !== "" ? <p>{address.name}</p> : null}
        {address.lines.map((line, index) => (
          <p key={`${line}-${index}`}>{line}</p>
        ))}
        {address.phone !== "" ? <p>{address.phone}</p> : null}
        {address.email !== "" ? <p>{address.email}</p> : null}
      </div>
    </div>
  );
}

function PaymentCheckingCard({ order, orderKey }: { order: number; orderKey: string }) {
  return (
    <main className="container-home pt-[60px] pb-[80px]">
      <div className="max-w-[560px] mx-auto rounded-[20px] border border-border bg-white px-6 py-10 text-center">
        <h1 className="font-head text-[28px] font-semibold text-navy">
          กำลังตรวจสอบการชำระเงิน
        </h1>
        <PaymentStatusPoller order={order} orderKey={orderKey} stayOnPaid />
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
    const paid = result.status === "paid";

    if (result.status === "failed") {
      redirect("/checkout/?payment=failed");
    }

    if (paid || (result.status === "pending" && result.qrUrl !== "")) {
      const total = moneyFromMinor(result.totalMinor);
      const orderDetail = result.order;
      const orderDate =
        orderDetail === null ? "" : formatOrderDate(orderDetail.date);
      const qrUrl = result.status === "pending" ? result.qrUrl : "";
      const expiresAt = result.status === "pending" ? result.expiresAt : "";

      return (
        <main className="px-4 pb-[80px]">
          <div className="mx-auto w-full max-w-[960px]">
            <h1 className="mb-[64px] mt-[88px] text-center font-head text-[30px] font-semibold leading-[36px] text-navy">
              สั่งซื้อและชำระเงิน
            </h1>

            <section className="rounded-[10px] border border-border bg-white px-6 py-8 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-ok text-white">
                <svg
                  aria-hidden="true"
                  className="h-7 w-7"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h2 className="mt-4 text-[26px] font-bold leading-[34px] text-navy">
                {paid
                  ? "ชำระเงินเรียบร้อยแล้ว ขอบคุณค่ะ"
                  : "ได้รับรายการสั่งซื้อเรียบร้อยแล้ว ขอบคุณค่ะ"}
              </h2>
              <p className="mt-[10px] text-[15px] leading-[22.5px] text-slate-ink">
                {paid
                  ? "เราได้รับการชำระเงินของคุณเรียบร้อยแล้ว ขอบคุณที่ไว้วางใจ 1577shop นะคะ 🙏 ร้านค้าจะดำเนินการจัดส่งสินค้าภายใน 3-5 วันทำการ หากมีข้อสงสัยเพิ่มเติม สามารถติดต่อ Line: @1577shop ได้เลยค่ะ"
                  : "ได้รับคำสั่งซื้อเรียบร้อยแล้ว ขอบคุณที่ไว้วางใจ 1577shop นะคะ 🙏 ร้านค้าจะดำเนินการจัดส่งสินค้าภายใน 3-5 วันทำการ หากมีข้อสงสัยเพิ่มเติม สามารถติดต่อ Line: @1577shop ได้เลยค่ะ"}
              </p>
            </section>

            <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
              {result.orderNumber !== "" ? (
                <OverviewCard
                  label="เลขที่คำสั่งซื้อ:"
                  value={`#${result.orderNumber}`}
                />
              ) : null}
              {orderDetail !== null && orderDate !== "" ? (
                <OverviewCard label="วันที่:" value={orderDate} />
              ) : null}
              {!paid || orderDetail !== null ? (
                <OverviewCard label="รวมทั้งหมด:" value={formatMoney(total)} />
              ) : null}
              <OverviewCard
                label="วิธีการชำระเงิน:"
                value="จ่ายด้วย PromptPay"
              />
            </div>

            {paid ? (
              <ClearCartOnMount orderId={order} />
            ) : (
              <>
                <section className="mt-7 text-center">
                  <p className="text-[14px] font-bold leading-[24px] text-navy">
                    สแกน QR เพื่อชำระเงิน
                  </p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrUrl}
                    alt="QR พร้อมเพย์"
                    width={306}
                    height={434}
                    className="mx-auto mt-[14px] block h-auto w-[306px]"
                  />
                  <a
                    href={qrUrl}
                    download="qr_code.png"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-[36px] items-center rounded-[4px] bg-action px-3 text-[14px] font-bold text-white"
                  >
                    ดาวน์โหลด QR
                  </a>
                  <div className="text-center">
                    <QrCountdown expiresAt={expiresAt} />
                  </div>
                  <div className="sr-only">
                    <PaymentStatusPoller order={order} orderKey={key} stayOnPaid expiresAt={expiresAt} />
                  </div>
                </section>

                <div className="mt-[21px] min-h-[215px] border border-black px-[15px] pb-[29px] pt-[29px]">
                  <p className="mb-[14px] text-center text-[14px] font-bold leading-[24px] text-navy">
                    วิธีการชำระเงิน:
                  </p>
                  <ol className="list-decimal pb-[21px] pl-[18px] text-[14px] text-body">
                    <li className="leading-[24px]">ดาวน์โหลด QR code หรือเปิดแอปธนาคารที่คุณใช้เพื่อสแกน</li>
                    <li className="leading-[24px]">ตรวจสอบรายละเอียดการชำระเงินให้ถูกต้อง</li>
                    <li className="leading-[24px]">นำภาพ QR code เข้าแอปธนาคารหรือสแกน QR code ด้วยแอปธนาคารเพื่อชำระเงิน</li>
                    <li className="leading-[24px]">หน้านี้จะอัปเดตอัตโนมัติเมื่อชำระเงินสำเร็จ</li>
                  </ol>
                </div>
              </>
            )}

            {orderDetail !== null ? (
              <section className="mt-14 rounded-[10px] border border-border bg-white px-[30px] py-7">
                <h2 className="pb-[10px] text-[16px] font-bold leading-[20px] text-navy">
                  รายละเอียดการสั่งซื้อ
                </h2>
                <div className="mt-[14px] flex h-[37px] items-center justify-between rounded-[6px] bg-slate-bg px-[14px] text-[12px] font-bold text-slate">
                  <span>สินค้า</span>
                  <span>รวม</span>
                </div>

                {orderDetail.items.map((item, index) => (
                  <div
                    key={`${item.name}-${index}`}
                    className="flex min-h-[61px] items-center border-b border-slate-line px-[14px] py-[10px]"
                  >
                    {item.image !== "" ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.image}
                          alt={item.name}
                          width={40}
                          height={40}
                          loading="lazy"
                          className="h-10 w-10 shrink-0 rounded-[8px] border border-slate-line object-contain"
                        />
                      </>
                    ) : (
                      <div
                        aria-hidden="true"
                        className="h-10 w-10 shrink-0 rounded-[8px] border border-slate-line bg-slate-bg"
                      />
                    )}
                    <div className="ml-[28px] flex min-w-0 flex-1 items-center">
                      <span className="text-[16px] font-semibold leading-[27px] text-navy">
                        {item.name}
                      </span>
                      <span className="ml-2 shrink-0 rounded-[10px] bg-slate-bg px-[6px] py-[2px] text-[12px] font-semibold text-slate-ink">
                        × {item.quantity}
                      </span>
                    </div>
                    <span className="ml-auto shrink-0 text-right text-[14px] font-semibold text-navy">
                      {formatMoney(moneyFromMinor(item.totalMinor))}
                    </span>
                  </div>
                ))}

                <OrderTotals
                  order={orderDetail}
                  totalMinor={result.totalMinor}
                />
              </section>
            ) : null}

            {orderDetail !== null ? (
              <section className="mt-6 rounded-[10px] border border-border bg-white px-[30px] py-7">
                <div className="grid gap-6 sm:grid-cols-2">
                  <AddressBlock
                    title="ที่อยู่ในใบเสร็จ"
                    address={orderDetail.billing}
                  />
                  <AddressBlock
                    title="ที่อยู่จัดส่งสินค้า"
                    address={orderDetail.shipping}
                  />
                </div>
              </section>
            ) : null}

            <div className="mt-[31px] flex justify-center gap-[14px]">
              <Link
                href="/"
                className="inline-flex h-12 items-center gap-2 rounded-[8px] bg-navy px-7 text-[14px] font-semibold text-white"
              >
                <svg
                  aria-hidden="true"
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 14l-5-5 5-5" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 9h9a7 7 0 0 1 7 7v1" />
                </svg>
                กลับหน้าหลัก
              </Link>
              <Link
                href="/account/"
                className="inline-flex h-[50px] items-center gap-2 rounded-[8px] border border-slate-edge bg-slate-bg px-7 text-[14px] font-semibold text-slate-ink"
              >
                <svg
                  aria-hidden="true"
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 7v13h16V7" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 3h18v4H3zM9 11h6" />
                </svg>
                ดูคำสั่งซื้อของฉัน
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
