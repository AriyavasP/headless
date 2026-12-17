"use client";

import { useEffect, useRef } from "react";
import { clearCartAfterOrder } from "@/app/checkout/actions";

export default function ClearCartOnMount({
  orderId,
}: {
  orderId?: string | number;
}) {
  const clearedRef = useRef(false);

  useEffect(() => {
    if (clearedRef.current) return;
    clearedRef.current = true;

    if (orderId === undefined) {
      void clearCartAfterOrder().catch(() => {});
      return;
    }

    const storageKey = "rea-cart-cleared-" + orderId;
    let alreadyCleared = false;
    let storageAvailable = true;

    try {
      alreadyCleared = window.localStorage.getItem(storageKey) !== null;
    } catch {
      storageAvailable = false;
    }

    if (alreadyCleared) return;

    void clearCartAfterOrder()
      .then(() => {
        if (!storageAvailable) return;
        try {
          window.localStorage.setItem(storageKey, "1");
        } catch {
          // Ignore storage failures.
        }
      })
      .catch(() => {});
  }, [orderId]);

  return null;
}
