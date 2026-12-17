"use client";

import { useEffect, useState } from "react";

export function ExpirableQr({
  src,
  expiresAt,
}: {
  src: string;
  expiresAt: string;
}) {
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    if (expiresAt === "") {
      return;
    }

    const expiry = Date.parse(expiresAt);
    if (!Number.isFinite(expiry)) {
      return;
    }

    const now = Date.now();
    if (expiry <= now) {
      setExpired(true);
      return;
    }

    const delay = Math.min(expiry - now, 2_147_000_000);
    const timeout = setTimeout(() => setExpired(true), delay);

    return () => clearTimeout(timeout);
  }, [expiresAt]);

  return (
    <>
      <div className="relative mx-auto mt-[14px] w-[306px]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt="QR พร้อมเพย์"
          width={306}
          height={434}
          className="mx-auto block h-auto w-[306px]"
        />
        {expired ? (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-white/95 backdrop-blur-md"
          />
        ) : null}
      </div>
      {expired ? (
        <span
          aria-disabled="true"
          className="inline-flex h-[36px] items-center rounded-[4px] bg-action px-3 text-[14px] font-bold text-white cursor-not-allowed opacity-50"
        >
          ดาวน์โหลด QR
        </span>
      ) : (
        <a
          href={src}
          download="qr_code.png"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-[36px] items-center rounded-[4px] bg-action px-3 text-[14px] font-bold text-white"
        >
          ดาวน์โหลด QR
        </a>
      )}
    </>
  );
}
