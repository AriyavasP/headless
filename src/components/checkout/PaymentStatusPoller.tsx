"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { confirmPayment } from "@/app/checkout/actions";

const FIRST_CHECK_DELAY_MS = 2_000;
const POLL_INTERVAL_MS = 4_000;
const POLL_TIMEOUT_MS = 5 * 60_000;

const CHECKING_MESSAGE = "กำลังตรวจสอบการชำระเงิน...";
const TIMEOUT_MESSAGE =
  "ยังไม่ได้รับการยืนยันการชำระเงิน หากคุณชำระแล้วโปรดรอสักครู่หรือติดต่อร้านพร้อมหมายเลขคำสั่งซื้อ";

export function PaymentStatusPoller({
  order,
  orderKey,
}: {
  order: number;
  orderKey: string;
}) {
  const router = useRouter();
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    const startedAt = Date.now();
    let stopped = false;
    let firstTimer: ReturnType<typeof setTimeout> | undefined;
    let interval: ReturnType<typeof setInterval> | undefined;
    let timeout: ReturnType<typeof setTimeout> | undefined;

    function stop() {
      stopped = true;
      if (firstTimer !== undefined) clearTimeout(firstTimer);
      if (interval !== undefined) clearInterval(interval);
      if (timeout !== undefined) clearTimeout(timeout);
    }

    async function checkPayment() {
      if (stopped || document.hidden || Date.now() - startedAt >= POLL_TIMEOUT_MS) {
        return;
      }

      try {
        const result = await confirmPayment(order, orderKey);
        if (stopped) return;

        if (result.ok && result.status === "paid") {
          stop();
          router.replace(`/checkout/success/?order=${order}&pm=omise`);
          return;
        }

        if (result.ok && result.status === "failed") {
          stop();
          router.replace("/checkout/?payment=failed");
        }
      } catch {
        // Keep polling until the timeout.
      }
    }

    firstTimer = setTimeout(() => {
      void checkPayment();
      interval = setInterval(() => {
        void checkPayment();
      }, POLL_INTERVAL_MS);
    }, FIRST_CHECK_DELAY_MS);

    timeout = setTimeout(() => {
      stop();
      setTimedOut(true);
    }, POLL_TIMEOUT_MS);

    return stop;
  }, [order, orderKey, router]);

  return (
    <p className="mt-4 text-sm text-body" aria-live="polite">
      {timedOut ? TIMEOUT_MESSAGE : CHECKING_MESSAGE}
    </p>
  );
}
