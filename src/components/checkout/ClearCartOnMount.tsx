"use client";

import { useEffect, useRef } from "react";
import { clearCartAfterOrder } from "@/app/checkout/actions";

export default function ClearCartOnMount() {
  const clearedRef = useRef(false);

  useEffect(() => {
    if (clearedRef.current) return;
    clearedRef.current = true;
    void clearCartAfterOrder().catch(() => {});
  }, []);

  return null;
}
