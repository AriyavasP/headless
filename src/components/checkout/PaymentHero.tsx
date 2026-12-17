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
  const state = paid || cod ? "paid" : expired ? "expired" : "waiting";

  return (
    <section className="rounded-[10px] border border-border bg-white px-6 py-8 text-center">
      <div
        className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full ${
          state === "waiting"
            ? "bg-wait"
            : state === "expired"
              ? "bg-sale-badge"
              : "bg-ok"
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
        ) : state === "waiting" ? (
          <svg
            aria-hidden="true"
            className="h-7 w-7"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z" />
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 7v5l3 2"
            />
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
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        )}
      </div>
      <h2 className="mt-4 text-[26px] font-bold leading-[34px] text-navy">
        {state === "expired"
          ? "QR หมดอายุแล้ว"
          : state === "waiting"
            ? "รอชำระเงิน"
            : cod
              ? "ได้รับคำสั่งซื้อเรียบร้อยแล้ว ขอบคุณค่ะ"
              : "ชำระเงินเรียบร้อยแล้ว ขอบคุณค่ะ"}
      </h2>
      <p className="mt-[10px] text-[15px] leading-[22.5px] text-slate-ink">
        {state === "expired"
          ? "QR สำหรับชำระเงินหมดอายุแล้ว กรุณาสั่งซื้อใหม่อีกครั้ง หากชำระเงินไปแล้วหรือมีข้อสงสัย สามารถติดต่อ Line: @1577shop ได้เลยค่ะ"
          : state === "waiting"
            ? "กรุณาสแกน QR ด้านล่างเพื่อชำระเงิน หน้านี้จะอัปเดตอัตโนมัติเมื่อชำระเงินสำเร็จ หากมีข้อสงสัย สามารถติดต่อ Line: @1577shop ได้เลยค่ะ"
            : cod
              ? "ได้รับคำสั่งซื้อเรียบร้อยแล้ว ขอบคุณที่ไว้วางใจ 1577shop นะคะ 🙏 ชำระเงินกับพนักงานจัดส่งเมื่อได้รับสินค้า ร้านค้าจะดำเนินการจัดส่งสินค้าภายใน 3-5 วันทำการ หากมีข้อสงสัยเพิ่มเติม สามารถติดต่อ Line: @1577shop ได้เลยค่ะ"
              : "เราได้รับการชำระเงินของคุณเรียบร้อยแล้ว ขอบคุณที่ไว้วางใจ 1577shop นะคะ 🙏 ร้านค้าจะดำเนินการจัดส่งสินค้าภายใน 3-5 วันทำการ หากมีข้อสงสัยเพิ่มเติม สามารถติดต่อ Line: @1577shop ได้เลยค่ะ"}
      </p>
    </section>
  );
}
