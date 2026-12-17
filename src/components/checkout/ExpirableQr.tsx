"use client";

import { useQrExpired } from "@/components/checkout/useQrExpired";

export function ExpirableQr({
  src,
  expiresAt,
}: {
  src: string;
  expiresAt: string;
}) {
  const expired = useQrExpired(expiresAt);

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
