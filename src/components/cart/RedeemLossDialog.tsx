"use client";

import { useEffect, useId, useRef } from "react";
import { cachedRedeemMinBaht } from "./redeemConfig";

export function RedeemLossDialog({ open, onConfirm, onCancel }: { open: boolean; onConfirm: () => void; onCancel: () => void }) {
  const titleId = useId();
  const descId = useId();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
    } else {
      if (dialog.open) dialog.close();
    }
  }, [open]);

  const min = cachedRedeemMinBaht().toLocaleString("th-TH");

  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby={titleId}
      aria-describedby={descId}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape") {
          e.preventDefault();
          onCancel();
        }
      }}
      className="m-auto w-[min(340px,calc(100vw-32px))] rounded-[8px] border border-border bg-white p-6 text-navy backdrop:bg-black/50"
    >
      <h2 id={titleId} className="text-center font-head text-[18px] font-semibold leading-[1.4] text-navy">
        ของแลกซื้อจะหายจากตะกร้า
      </h2>
      <p id={descId} className="mt-3 text-center text-[15px] leading-[1.6] text-body">
        ถ้าทำรายการนี้ ยอดซื้อจะ{" "}
        <strong className="font-semibold text-sale">ไม่ถึง {min} บาท</strong>
        <br />
        และ <strong className="font-semibold text-sale">ของแลกซื้อจะถูกนำออก</strong>
      </p>
      <div className="mt-6 flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onCancel}
          autoFocus
          className="inline-flex h-[50px] w-full items-center justify-center rounded-pill bg-navy px-6 text-base font-semibold text-white"
        >
          เก็บของแลกซื้อไว้
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="inline-flex h-[50px] w-full items-center justify-center rounded-pill border border-navy bg-white px-6 text-base font-semibold text-navy transition-colors duration-200 hover:bg-slate-bg"
        >
          ทำต่อ และนำออก
        </button>
      </div>
    </dialog>
  );
}
