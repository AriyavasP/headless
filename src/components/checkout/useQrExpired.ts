"use client";

import { useEffect, useState } from "react";

export function useQrExpired(expiresAt: string): boolean {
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

  return expired;
}
