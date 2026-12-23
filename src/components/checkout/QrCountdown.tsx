"use client";

import { useEffect, useState } from "react";

export function QrCountdown({ expiresAt }: { expiresAt: string }) {
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);

  useEffect(() => {
    const expiresTime = Date.parse(expiresAt);

    if (expiresAt.trim() === "" || !Number.isFinite(expiresTime)) {
      setRemainingSeconds(null);
      return;
    }

    let timer: number | undefined;
    let stopped = false;

    function updateCountdown() {
      const remainingMs = expiresTime - Date.now();
      setRemainingSeconds(Math.max(0, Math.ceil(remainingMs / 1000)));

      if (remainingMs > 0 && !stopped) {
        timer = window.setTimeout(updateCountdown, 1000);
      }
    }

    updateCountdown();

    return () => {
      stopped = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [expiresAt]);

  if (remainingSeconds === null) {
    return null;
  }

  if (remainingSeconds === 0) {
    return (
      <p className="mt-3 text-[14px] font-semibold leading-[23px] text-navy">
        QR หมดอายุแล้ว กรุณาสั่งซื้อใหม่
      </p>
    );
  }

  const hours = Math.floor(remainingSeconds / 3600);
  const minutes = Math.floor((remainingSeconds % 3600) / 60);
  const seconds = remainingSeconds % 60;
  const countdown = [hours, minutes, seconds]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");

  return (
    <p className="mt-3 text-[14px] font-normal leading-[23px] text-navy tabular-nums">
      <span
        aria-hidden="true"
        className="mr-2 inline-block h-2 w-2 rounded-full bg-ok align-middle motion-safe:animate-pulse"
      />
      {`ชำระเงินภายใน ${countdown}`}
    </p>
  );
}
