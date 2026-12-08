"use client";

import { useEffect, useSyncExternalStore } from "react";
import { getCartCount, setCartCount, subscribeCartCount } from "./cartCountStore";

export function CartBadge({ serverCount }: { serverCount: number }) {
  useEffect(() => setCartCount(serverCount), [serverCount]);
  // until the store has been synced after hydration, show what the server rendered
  const live = useSyncExternalStore(subscribeCartCount, getCartCount, () => serverCount);
  return <>{live}</>;
}
