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
      <div className="relative mx-auto mt-[14px] w-full max-w-[306px] motion-safe:animate-[pay-pop_0.5s_ease-out_both]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt="QR พร้อมเพย์"
          width={306}
          height={434}
          className="mx-auto block h-auto w-full max-w-[306px] transition-[filter,opacity] duration-300"
        />
        {expired ? (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-white/95 backdrop-blur-md motion-safe:animate-[pay-fade_0.4s_ease-out_both]"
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
          className="inline-flex h-[36px] items-center rounded-[4px] bg-action px-3 text-[14px] font-bold text-white transition-[background-color,transform] duration-200 ease-out hover:bg-navy hover:-translate-y-[1px] active:translate-y-0 active:scale-[0.97] motion-reduce:transition-none motion-reduce:transform-none"
        >
          ดาวน์โหลด QR
        </a>
      )}
    </>
  );
}
