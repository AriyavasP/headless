"use client";

import { useEffect, useRef } from "react";
import { buildPurchaseEvent, pushEvent } from "@/lib/analytics/events";

type PurchaseEventItem = {
  name: string;
  quantity: number;
  totalMinor: number;
};

export function PurchaseEvent({
  orderNumber,
  totalMinor,
  items,
}: {
  orderNumber: string;
  totalMinor: number;
  items: PurchaseEventItem[];
}) {
  const firedFor = useRef<string | null>(null);

  useEffect(() => {
    if (firedFor.current === orderNumber) return;
    firedFor.current = orderNumber;

    const storageKey = `analytics:purchase:${orderNumber}`;
    try {
      if (window.sessionStorage.getItem(storageKey) !== null) return;
      window.sessionStorage.setItem(storageKey, "1");
    } catch {
      // sessionStorage is unavailable. The ref still limits this mount to one event.
    }

    pushEvent(
      buildPurchaseEvent({
        transactionId: orderNumber,
        value: { amount: totalMinor, currency: "THB", minorUnit: 2 },
        items,
      }),
    );
  }, [items, orderNumber, totalMinor]);

  return null;
}
