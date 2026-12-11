import Link from "next/link";
import { redirect } from "next/navigation";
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
      <p className="text-[12px] font-medium text-slate">{label}</p>
      <p className="mt-1 text-[16px] font-bold text-navy">{value}</p>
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
    <div className="ml-auto mt-6 grid w-fit grid-cols-[auto_auto] gap-x-8 gap-y-4 text-right">
      <span className="text-[14px] text-slate">รวม:</span>
      <span className="text-[16px] font-semibold text-navy">
        {formatMoney(moneyFromMinor(order.subtotalMinor))}
      </span>

      {order.discountMinor > 0 ? (
        <>
          <span className="text-[14px] text-slate">ส่วนลด:</span>
          <span className="text-[16px] font-semibold text-navy">
            {`-${formatMoney(moneyFromMinor(order.discountMinor))}`}
          </span>
        </>
      ) : null}

      <span className="text-[14px] text-slate">การจัดส่ง:</span>
      <span className="text-[16px] font-semibold text-navy">
        {shippingValue(order)}
      </span>

      <span className="text-[14px] text-slate">วิธีการชำระเงิน:</span>
      <span className="text-[16px] font-semibold text-navy">
        จ่ายด้วย PromptPay
      </span>

      <div aria-hidden="true" className="col-span-2 border-t border-slate-line" />

      <span className="text-[14px] font-bold text-navy">รวมทั้งหมด:</span>
      <span className="text-[18px] font-bold text-navy">
        {formatMoney(moneyFromMinor(totalMinor))}
      </span>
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
      <h2 className="pb-[10px] text-[17px] font-bold text-navy">{title}</h2>
      <div className="text-[15px] leading-[1.6] text-slate-ink">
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
      const total = moneyFromMinor(result.totalMinor);
      const orderDetail = result.order;
      const orderDate =
        orderDetail === null ? "" : formatOrderDate(orderDetail.date);

      return (
        <main className="container-home pt-[60px] pb-[80px]">
          <h1 className="text-center font-head text-[30px] font-semibold text-navy">
            สั่งซื้อและชำระเงิน
          </h1>

          <div className="mx-auto mt-[40px] w-full max-w-[960px] px-4">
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
              <h2 className="mt-4 text-[26px] font-bold text-navy">
                ได้รับรายการสั่งซื้อเรียบร้อยแล้ว ขอบคุณค่ะ
              </h2>
              <p className="mt-3 text-[15px] leading-[1.5] text-slate-ink">
                ได้รับคำสั่งซื้อเรียบร้อยแล้ว ขอบคุณที่ไว้วางใจ 1577shop นะคะ 🙏 ร้านค้าจะดำเนินการจัดส่งสินค้าภายใน 3-5 วันทำการ หากมีข้อสงสัยเพิ่มเติม สามารถติดต่อ Line: @1577shop ได้เลยค่ะ
              </p>
            </section>

            <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
              {result.orderNumber !== "" ? (
                <OverviewCard
                  label="เลขที่คำสั่งซื้อ:"
                  value={`#${result.orderNumber}`}
                />
              ) : null}
              {orderDetail !== null && orderDate !== "" ? (
                <OverviewCard label="วันที่:" value={orderDate} />
              ) : null}
              <OverviewCard label="รวมทั้งหมด:" value={formatMoney(total)} />
              <OverviewCard
                label="วิธีการชำระเงิน:"
                value="จ่ายด้วย PromptPay"
              />
            </div>

            <section className="mt-7 text-center">
              <p className="text-[14px] font-semibold text-navy">
                สแกน QR เพื่อชำระเงิน
              </p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={result.qrUrl}
                alt="QR พร้อมเพย์"
                width={240}
                height={240}
                className="mx-auto mt-4 h-auto w-[240px]"
              />
              <a
                href={result.qrUrl}
                download="qr_code.png"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-block rounded-[4px] bg-action px-3 py-[6px] text-[14px] font-bold text-white"
              >
                ดาวน์โหลด QR
              </a>
              <div className="text-center text-[14px] text-navy [&_p]:text-[14px] [&_p]:text-navy">
                <QrCountdown expiresAt={result.expiresAt} />
              </div>
              <div className="text-center text-[12px] text-slate [&_p]:mt-2 [&_p]:text-[12px] [&_p]:font-normal [&_p]:text-slate">
                <PaymentStatusPoller order={order} orderKey={key} />
              </div>
            </section>

            <div className="mt-8 border border-navy p-[15px]">
              <p className="text-center text-[14px] font-bold text-navy">
                วิธีการชำระเงิน:
              </p>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-[13px] text-body">
                <li>ดาวน์โหลด QR code หรือเปิดแอปธนาคารที่คุณใช้เพื่อสแกน</li>
                <li>ตรวจสอบรายละเอียดการชำระเงินให้ถูกต้อง</li>
                <li>นำภาพ QR code เข้าแอปธนาคารหรือสแกน QR code ด้วยแอปธนาคารเพื่อชำระเงิน</li>
                <li>หน้านี้จะอัปเดตอัตโนมัติเมื่อชำระเงินสำเร็จ</li>
              </ol>
            </div>

            {orderDetail !== null ? (
              <section className="mt-10 rounded-[10px] border border-border bg-white px-[30px] py-7">
                <h2 className="pb-[10px] text-[16px] font-bold text-navy">
                  รายละเอียดการสั่งซื้อ
                </h2>
                <div className="flex items-center justify-between rounded-[6px] bg-slate-bg px-[14px] py-2 text-[12px] font-bold text-slate">
                  <span>สินค้า</span>
                  <span>รวม</span>
                </div>

                {orderDetail.items.map((item, index) => (
                  <div
                    key={`${item.name}-${index}`}
                    className="flex min-h-[61px] items-center gap-3 border-b border-slate-line"
                  >
                    {item.image !== "" ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.image}
                          alt={item.name}
                          width={40}
                          height={40}
                          className="h-10 w-10 shrink-0 rounded-[8px] border border-slate-line object-contain"
                        />
                      </>
                    ) : (
                      <div
                        aria-hidden="true"
                        className="h-10 w-10 shrink-0 rounded-[8px] border border-slate-line bg-slate-bg"
                      />
                    )}
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <span className="text-[14px] font-semibold text-navy">
                        {item.name}
                      </span>
                      <span className="shrink-0 rounded-[10px] bg-slate-bg px-[6px] py-[2px] text-[12px] font-semibold text-slate-ink">
                        × {item.quantity}
                      </span>
                    </div>
                    <span className="shrink-0 pl-4 text-right text-[14px] font-semibold text-navy">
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
                <div className="grid gap-8 sm:grid-cols-2">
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

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/"
                className="inline-flex items-center justify-center rounded-[4px] bg-navy px-6 py-3 text-[14px] font-semibold text-white"
              >
                กลับหน้าหลัก
              </Link>
              <Link
                href="/account/"
                className="inline-flex items-center justify-center rounded-[4px] border border-border bg-slate-bg px-6 py-3 text-[14px] font-semibold text-navy"
              >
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
