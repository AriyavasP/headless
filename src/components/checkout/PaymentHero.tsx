"use client";

import { useQrExpired } from "@/components/checkout/useQrExpired";

export function PaymentHero({
  paid,
  cod = false,
  expiresAt,
}: {
  paid: boolean;
  cod?: boolean;
  expiresAt: string;
}) {
  const expired = useQrExpired(expiresAt);
  const state = paid || cod ? "paid" : expired ? "expired" : "pending";

  return (
    <section className="rounded-[10px] border border-border bg-white px-5 py-7 text-center sm:px-6 sm:py-8">
      <div
        key={state}
        className="relative mx-auto h-14 w-14 motion-safe:animate-[pay-pop_0.55s_ease-out_both]"
      >
        {state === "pending" ? (
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full bg-ok motion-safe:animate-[pay-ring_1.8s_ease-out_infinite]"
          />
        ) : null}
        <div
          className={`relative flex h-14 w-14 items-center justify-center rounded-full ${
            state === "expired" ? "bg-sale-badge" : "bg-ok"
          } text-white`}
        >
          {state === "expired" ? (
            <svg
              aria-hidden="true"
              className="h-7 w-7"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path strokeLinecap="round" d="M12 8v5m0 3.5h.01" />
            </svg>
          ) : (
            <svg
              aria-hidden="true"
              className="h-7 w-7"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path
                className="pay-check-path pay-check-run"
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M5 13l4 4L19 7"
              />
            </svg>
          )}
        </div>
      </div>
      <h2 className="mt-4 text-[22px] font-bold leading-[30px] text-navy [text-wrap:balance] sm:text-[26px] sm:leading-[34px] motion-safe:animate-[pay-rise_0.5s_ease-out_both] motion-safe:[animation-delay:150ms]">
        {state === "expired"
          ? "QR หมดอายุแล้ว"
          : cod
            ? "ได้รับคำสั่งซื้อเรียบร้อยแล้ว ขอบคุณค่ะ"
            : paid
              ? "ชำระเงินเรียบร้อยแล้ว ขอบคุณค่ะ"
              : "ได้รับรายการสั่งซื้อเรียบร้อยแล้ว ขอบคุณค่ะ"}
      </h2>
      <p className="mt-[10px] text-[15px] leading-[22.5px] text-slate-ink motion-safe:animate-[pay-rise_0.5s_ease-out_both] motion-safe:[animation-delay:250ms]">
        {state === "expired"
          ? "QR สำหรับชำระเงินหมดอายุแล้ว กรุณาสั่งซื้อใหม่อีกครั้ง หากชำระเงินไปแล้วหรือมีข้อสงสัย สามารถติดต่อ Line: @1577shop ได้เลยค่ะ"
          : cod
            ? "ได้รับคำสั่งซื้อเรียบร้อยแล้ว ขอบคุณที่ไว้วางใจ 1577shop นะคะ 🙏 ชำระเงินกับพนักงานจัดส่งเมื่อได้รับสินค้า ร้านค้าจะดำเนินการจัดส่งสินค้าภายใน 3-5 วันทำการ หากมีข้อสงสัยเพิ่มเติม สามารถติดต่อ Line: @1577shop ได้เลยค่ะ"
            : paid
              ? "เราได้รับการชำระเงินของคุณเรียบร้อยแล้ว ขอบคุณที่ไว้วางใจ 1577shop นะคะ 🙏 ร้านค้าจะดำเนินการจัดส่งสินค้าภายใน 3-5 วันทำการ หากมีข้อสงสัยเพิ่มเติม สามารถติดต่อ Line: @1577shop ได้เลยค่ะ"
              : "ได้รับคำสั่งซื้อเรียบร้อยแล้ว ขอบคุณที่ไว้วางใจ 1577shop นะคะ 🙏 ร้านค้าจะดำเนินการจัดส่งสินค้าภายใน 3-5 วันทำการ หากมีข้อสงสัยเพิ่มเติม สามารถติดต่อ Line: @1577shop ได้เลยค่ะ"}
      </p>
    </section>
  );
}
