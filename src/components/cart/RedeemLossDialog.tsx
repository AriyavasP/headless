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
      <h2 id={titleId} className="font-head text-lg font-semibold">
        ของแลกซื้อจะถูกนำออก
      </h2>
      <p id={descId} className="text-body mt-2">
        ถ้าทำรายการนี้ ยอดสั่งซื้อจะไม่ถึงขั้นต่ำ {min} บาท และสินค้าแลกซื้อจะถูกนำออกจากตะกร้า ต้องการดำเนินการต่อไหม
      </p>
      <div className="mt-4 flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          autoFocus
          className="rounded-pill border border-border bg-white text-navy h-11 px-4 min-h-[44px]"
        >
          ยกเลิก
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="rounded-pill bg-navy text-white h-11 px-4 min-h-[44px]"
        >
          ดำเนินการต่อ
        </button>
      </div>
    </dialog>
  );
}
