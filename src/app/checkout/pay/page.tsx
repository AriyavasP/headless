import Link from "next/link";
import { redirect } from "next/navigation";
import { PurchaseEvent } from "@/components/analytics/PurchaseEvent";
import ClearCartOnMount from "@/components/checkout/ClearCartOnMount";
import { DotSpinner } from "@/components/catalogue/DotSpinner";
import { ExpirableQr } from "@/components/checkout/ExpirableQr";
import { PaymentHero } from "@/components/checkout/PaymentHero";
import { PaymentStatusPoller } from "@/components/checkout/PaymentStatusPoller";
import { QrCountdown } from "@/components/checkout/QrCountdown";
import { provinceDisplayName } from "@/config/thProvinces";
import { formatMoney } from "@/lib/money";
import { confirmPaymentRequest } from "@/lib/woocommerce/omise-backend";
import type {
  PaymentOrderAddress,
  PaymentOrderDetail,
} from "@/lib/woocommerce/omise-backend";
import type { Money } from "@/lib/woocommerce/types";

export const dynamic = "force-dynamic";

const ORDER_KEY_PATTERN = /^wc_order_[A-Za-z0-9]{6,40}$/;
const PM_VALUES = ["omise", "omise_promptpay", "omise_truemoney", "omise_rabbit_linepay"];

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
    pm?: string | string[];
    resume?: string | string[];
  }>;
};

function readPm(pm?: string | string[]): string {
  return typeof pm === "string" && PM_VALUES.includes(pm)
    ? pm
    : "omise_promptpay";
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

function OverviewCard({
  label,
  value,
  index = 0,
}: {
  label: string;
  value: string;
  index?: number;
}) {
  return (
    <div
      className="min-w-0 rounded-[10px] border border-border bg-white px-[14px] py-3 sm:px-[18px] sm:py-4 transition-[transform,border-color] duration-200 ease-out hover:-translate-y-[2px] hover:border-slate-line motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-safe:animate-[pay-rise_0.5s_ease-out_both]"
      style={{ animationDelay: `${index * 80}ms` }}
    >
      <p className="text-[12px] font-medium leading-[21px] text-slate">
        {label}
      </p>
      <p className="mt-[1px] text-[16px] font-bold leading-[21px] text-navy break-words">
        {value}
      </p>
    </div>
  );
}

function OrderTotals({
  order,
  totalMinor,
  paymentLabel,
}: {
  order: PaymentOrderDetail;
  totalMinor: number | null;
  paymentLabel: string;
}) {
  return (
    <div className="w-full">
      <div className="grid grid-cols-[1fr_auto] gap-x-4 sm:grid-cols-[1fr_269px] sm:gap-x-0 px-0 sm:px-[14px] pb-2 pt-3">
        <span className="text-right text-[16px] font-medium text-slate">
          รวม:
        </span>
        <span className="text-right text-[16px] font-semibold text-navy break-words">
          {formatMoney(moneyFromMinor(order.subtotalMinor))}
        </span>
      </div>

      {order.discountMinor > 0 ? (
        <div className="grid grid-cols-[1fr_auto] gap-x-4 sm:grid-cols-[1fr_269px] sm:gap-x-0 px-0 sm:px-[14px] py-2">
          <span className="text-right text-[16px] font-medium text-slate">
            ส่วนลด:
          </span>
          <span className="text-right text-[16px] font-semibold text-navy break-words">
            {`-${formatMoney(moneyFromMinor(order.discountMinor))}`}
          </span>
        </div>
      ) : null}

      <div className="grid grid-cols-[1fr_auto] gap-x-4 sm:grid-cols-[1fr_269px] sm:gap-x-0 px-0 sm:px-[14px] py-2">
        <span className="text-right text-[16px] font-medium text-slate">
          การจัดส่ง:
        </span>
        <span className="text-right text-[16px] font-semibold text-navy break-words">
          {shippingValue(order)}
        </span>
      </div>

      <div className="grid grid-cols-[1fr_auto] gap-x-4 sm:grid-cols-[1fr_269px] sm:gap-x-0 px-0 sm:px-[14px] py-2">
        <span className="text-right text-[16px] font-medium text-slate">
          วิธีการชำระเงิน:
        </span>
        <span className="text-right text-[16px] font-semibold text-navy break-words">
          {paymentLabel}
        </span>
      </div>

      {totalMinor !== null ? (
        <div className="grid grid-cols-[1fr_auto] gap-x-4 sm:grid-cols-[1fr_269px] sm:gap-x-0 border-t border-slate-line px-0 sm:px-[14px] py-[10px]">
          <span className="text-right text-[15px] font-bold text-navy">
            รวมทั้งหมด:
          </span>
          <span className="text-right text-[16px] font-bold text-navy break-words">
            {formatMoney(moneyFromMinor(totalMinor))}
          </span>
        </div>
      ) : null}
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
      <div className="text-[16px] leading-[26px] text-slate-ink [overflow-wrap:anywhere]">
        {address.name !== "" ? (
          <p>
            <span className="font-semibold text-navy">ชื่อ:</span> {address.name}
          </p>
        ) : null}
        {address.fields !== null ? (
          <>
            {address.fields.address1.trim() !== "" ? (
              <p>
                <span className="font-semibold text-navy">ที่อยู่:</span> {address.fields.address1}
              </p>
            ) : null}
            {address.fields.subdistrict.trim() !== "" ? (
              <p>
                <span className="font-semibold text-navy">แขวง / ตำบล:</span> {address.fields.subdistrict}
              </p>
            ) : null}
            {address.fields.district.trim() !== "" ? (
              <p>
                <span className="font-semibold text-navy">เขต / อำเภอ:</span> {address.fields.district}
              </p>
            ) : null}
            {address.fields.province.trim() !== "" ? (
              <p>
                <span className="font-semibold text-navy">จังหวัด:</span> {provinceDisplayName(address.fields.province)}
              </p>
            ) : null}
            {address.fields.postcode.trim() !== "" ? (
              <p>
                <span className="font-semibold text-navy">รหัสไปรษณีย์:</span> {address.fields.postcode}
              </p>
            ) : null}
          </>
        ) : address.lines.length > 0 ? (
          <p>
            <span className="font-semibold text-navy">ที่อยู่:</span> {address.lines.join(" ")}
          </p>
        ) : null}
        {address.phone !== "" ? (
          <p>
            <span className="font-semibold text-navy">โทรศัพท์:</span> {address.phone}
          </p>
        ) : null}
        {address.email !== "" && !address.email.endsWith("@guest.invalid") ? (
          <p>
            <span className="font-semibold text-navy">อีเมล:</span> {address.email}
          </p>
        ) : null}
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
  const params = await searchParams;
  const paymentParams = readPaymentParams(params);

  if (!paymentParams) {
    redirect("/cart/");
  }

  const pmParam = readPm(params.pm);
  const { order, key } = paymentParams;
  const result = await confirmPaymentRequest(order, key);

  if (result.ok) {
    const isCod = result.paymentMethod === "cod";
    const method = isCod ? "cod" : pmParam;
    const paymentLabel =
      method === "cod"
        ? "ชำระเงินปลายทาง"
        : method === "omise"
          ? "บัตรเครดิต / บัตรเดบิต"
          : method === "omise_rabbit_linepay"
            ? "LINE Pay"
            : method === "omise_truemoney"
              ? "จ่ายด้วย TrueMoney Wallet"
              : "จ่ายด้วย PromptPay";
    const paid = result.status === "paid";
    const done = paid || isCod;

    if (result.status === "failed") {
      redirect("/checkout/?payment=failed");
    }

    if (
      result.status === "pending" &&
      result.qrUrl === "" &&
      typeof result.authorizeUrl === "string" &&
      result.authorizeUrl !== "" &&
      params.resume === "1"
    ) {
      redirect(result.authorizeUrl);
    }

    if (done || (result.status === "pending" && result.qrUrl !== "")) {
      const total =
        result.totalMinor === null ? null : moneyFromMinor(result.totalMinor);
      const orderDetail = result.order;
      const orderDate =
        orderDetail === null ? "" : formatOrderDate(orderDetail.date);
      const qrUrl = result.status === "pending" ? result.qrUrl : "";
      const expiresAt = result.status === "pending" ? result.expiresAt : "";

      const showOrderNumber = result.orderNumber !== "";
      const showOrderDate = orderDetail !== null && orderDate !== "";
      const showTotal = total !== null && (!done || orderDetail !== null);
      const orderNumberIndex = 0;
      const dateIndex = showOrderNumber ? 1 : 0;
      const totalIndex = (showOrderNumber ? 1 : 0) + (showOrderDate ? 1 : 0);
      const paymentMethodIndex = totalIndex + (showTotal ? 1 : 0);

      return (
        <main className="px-4 pb-[80px]">
          <div className="mx-auto w-full max-w-[960px]">
            <h1 className="mb-8 mt-10 text-center font-head text-[26px] font-semibold leading-[32px] text-navy sm:mb-[64px] sm:mt-[88px] sm:text-[30px] sm:leading-[36px]">
              สั่งซื้อและชำระเงิน
            </h1>

            <PaymentHero paid={done} cod={isCod} expiresAt={expiresAt} />

            <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {result.orderNumber !== "" ? (
                <OverviewCard
                  label="เลขที่คำสั่งซื้อ:"
                  value={`#${result.orderNumber}`}
                  index={orderNumberIndex}
                />
              ) : null}
              {orderDetail !== null && orderDate !== "" ? (
                <OverviewCard label="วันที่:" value={orderDate} index={dateIndex} />
              ) : null}
              {total !== null && (!done || orderDetail !== null) ? (
                <OverviewCard
                  label="รวมทั้งหมด:"
                  value={formatMoney(total)}
                  index={totalIndex}
                />
              ) : null}
              <OverviewCard
                label="วิธีการชำระเงิน:"
                value={paymentLabel}
                index={paymentMethodIndex}
              />
            </div>

            {done ? (
              <>
                <ClearCartOnMount orderId={order} />
                {orderDetail !== null && result.totalMinor !== null ? (
                  <PurchaseEvent
                    orderNumber={result.orderNumber}
                    totalMinor={result.totalMinor}
                    items={orderDetail.items.map(({ name, quantity, totalMinor }) => ({
                      name,
                      quantity,
                      totalMinor,
                    }))}
                  />
                ) : null}
              </>
            ) : (
              <>
                <section className="mt-7 text-center motion-safe:animate-[pay-fade_0.5s_ease-out_both]">
                  <p className="text-[14px] font-bold leading-[24px] text-navy">
                    สแกน QR เพื่อชำระเงิน
                  </p>
                  <ExpirableQr src={qrUrl} expiresAt={expiresAt} />
                  <div className="text-center">
                    <QrCountdown expiresAt={expiresAt} />
                  </div>
                  <div className="text-center">
                    <div className="mx-auto mt-4 inline-flex max-w-full items-center gap-2 rounded-[12px] bg-sky-soft px-4 py-2 text-[14px] text-navy">
                      <DotSpinner size={18} />
                      <PaymentStatusPoller order={order} orderKey={key} stayOnPaid expiresAt={expiresAt} />
                    </div>
                  </div>
                </section>

                <div className="mt-[21px] sm:min-h-[215px] border border-black px-[15px] py-5 sm:pb-[29px] sm:pt-[29px]">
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
              <section className="mt-10 sm:mt-14 rounded-[10px] border border-border bg-white px-4 py-5 sm:px-[30px] sm:py-7 motion-safe:animate-[pay-fade_0.5s_ease-out_both]">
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
                    className="flex min-h-[61px] items-center gap-3 border-b border-slate-line px-0 sm:px-[14px] py-[10px]"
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
                    <div className="flex min-w-0 flex-1 items-center sm:ml-[16px]">
                      <span className="min-w-0 break-words text-[15px] sm:text-[16px] font-semibold leading-[27px] text-navy">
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
                  paymentLabel={paymentLabel}
                />
              </section>
            ) : null}

            {orderDetail !== null ? (
              <section className="mt-6 rounded-[10px] border border-border bg-white px-4 py-5 sm:px-[30px] sm:py-7 motion-safe:animate-[pay-fade_0.5s_ease-out_both]">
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

            <div className="mt-[31px] flex flex-col gap-3 sm:flex-row sm:justify-center sm:gap-[14px]">
              <Link
                href="/"
                className="group inline-flex h-12 items-center justify-center gap-2 rounded-[8px] bg-navy px-7 text-[14px] font-semibold text-white transition-[transform,background-color,color,border-color] duration-200 ease-out hover:-translate-y-[2px] hover:bg-navy/90 active:translate-y-0 active:scale-[0.98] motion-reduce:transition-none motion-reduce:transform-none"
              >
                <svg
                  aria-hidden="true"
                  className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-[3px] motion-reduce:transition-none motion-reduce:transform-none"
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
                href="/account/orders/"
                className="group inline-flex h-12 items-center justify-center gap-2 rounded-[8px] border border-slate-edge bg-slate-bg px-7 text-[14px] font-semibold text-slate-ink transition-[transform,background-color,color,border-color] duration-200 ease-out hover:-translate-y-[2px] hover:border-navy hover:bg-white active:translate-y-0 active:scale-[0.98] motion-reduce:transition-none motion-reduce:transform-none"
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
