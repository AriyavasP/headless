"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { confirmPayment, getPaymentSocket } from "@/app/checkout/actions";
import { buildSuccessPath } from "@/lib/checkout/success-outcome";
import { connectPaymentSocket } from "@/lib/checkout/payment-socket";

const FIRST_CHECK_DELAY_MS = 2_000;
const POLL_INTERVAL_MS = 4_000;
const POLL_TIMEOUT_MS = 5 * 60_000;
const SLOW_POLL_INTERVAL_MS = 30_000;
// Kept short so a missing or delayed Omise webhook costs the customer at most a couple of seconds.
const SOCKET_READY_INTERVAL_MS = 6_000;

const CHECKING_MESSAGE = "กำลังตรวจสอบการชำระเงิน...";
const TIMEOUT_MESSAGE =
  "ยังไม่ได้รับการยืนยันการชำระเงิน หากคุณชำระแล้วโปรดรอสักครู่หรือติดต่อร้านพร้อมหมายเลขคำสั่งซื้อ";

export function PaymentStatusPoller({
  order,
  orderKey,
  stayOnPaid = false,
  expiresAt = "",
}: {
  order: number;
  orderKey: string;
  stayOnPaid?: boolean;
  expiresAt?: string;
}) {
  const router = useRouter();
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    const startedAt = Date.now();
    const expiresTime = Date.parse(expiresAt);
    const deadlineMs = Number.isFinite(expiresTime)
      ? Math.max(expiresTime - Date.now(), POLL_TIMEOUT_MS)
      : POLL_TIMEOUT_MS;
    let stopped = false;
    let firstTimer: ReturnType<typeof setTimeout> | undefined;
    let interval: ReturnType<typeof setInterval> | undefined;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let slowTimer: ReturnType<typeof setTimeout> | undefined;
    let socketStop: (() => void) | undefined;
    let checkInFlight = false;
    let checkQueued = false;
    let currentIntervalDelay = POLL_INTERVAL_MS;
    let slowPhase = false;

    function stop() {
      stopped = true;
      if (firstTimer !== undefined) clearTimeout(firstTimer);
      if (interval !== undefined) clearInterval(interval);
      if (timeout !== undefined) clearTimeout(timeout);
      if (slowTimer !== undefined) clearTimeout(slowTimer);
      if (socketStop) socketStop();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    }

    function setPollingInterval(delay: number) {
      const effectiveDelay = slowPhase ? SLOW_POLL_INTERVAL_MS : delay;
      currentIntervalDelay = effectiveDelay;
      if (interval !== undefined) {
        clearInterval(interval);
        interval = undefined;
      }
      if (!stopped) {
        interval = setInterval(() => {
          void checkPayment();
        }, effectiveDelay);
      }
    }

    async function checkPayment() {
      if (stopped || document.hidden || Date.now() - startedAt >= deadlineMs) {
        return;
      }

      if (checkInFlight) {
        checkQueued = true;
        return;
      }

      checkInFlight = true;
      try {
        const result = await confirmPayment(order, orderKey);
        if (stopped) return;

        if (result.ok && result.status === "paid") {
          if (stayOnPaid) {
            router.refresh();
            return;
          }
          stop();
          router.replace(buildSuccessPath(order, orderKey));
          return;
        }

        if (result.ok && result.status === "failed") {
          stop();
          router.replace("/checkout/?payment=failed");
        }
      } catch {
        // Keep polling until the timeout.
      } finally {
        checkInFlight = false;
        if (checkQueued) {
          checkQueued = false;
          void checkPayment();
        }
      }
    }

    function handleVisibilityChange() {
      if (!document.hidden) {
        void checkPayment();
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);

    socketStop = connectPaymentSocket({
      getSocket: async () => {
        try {
          const result = await getPaymentSocket(order, orderKey);
          if (result.ok) {
            return { ok: true, url: result.url, ticket: result.ticket };
          }
          return { ok: false };
        } catch {
          return { ok: false };
        }
      },
      onReady: () => {
        if (stopped) return;
        if (firstTimer !== undefined) {
          clearTimeout(firstTimer);
          firstTimer = undefined;
        }
        setPollingInterval(SOCKET_READY_INTERVAL_MS);
        void checkPayment();
      },
      onEvent: () => {
        if (stopped) return;
        void checkPayment();
      },
      onDown: () => {
        if (stopped) return;
        setPollingInterval(POLL_INTERVAL_MS);
      },
    });

    firstTimer = setTimeout(() => {
      firstTimer = undefined;
      void checkPayment();
      setPollingInterval(POLL_INTERVAL_MS);
    }, FIRST_CHECK_DELAY_MS);

    timeout = setTimeout(() => {
      stop();
      setTimedOut(true);
    }, deadlineMs);

    if (deadlineMs > POLL_TIMEOUT_MS) {
      slowTimer = setTimeout(() => {
        slowPhase = true;
        setPollingInterval(SLOW_POLL_INTERVAL_MS);
      }, POLL_TIMEOUT_MS);
    }

    return stop;
  }, [order, orderKey, router, stayOnPaid, expiresAt]);

  return (
    <p className="mt-4 text-sm text-body" aria-live="polite">
      {timedOut ? TIMEOUT_MESSAGE : CHECKING_MESSAGE}
    </p>
  );
}
