import { loadDrawerCoupons, type DrawerCoupon } from "@/app/cart/actions";

// Coupons change rarely and there are few of them, so they are fetched at most once per 10 minutes per tab
// (kept in sessionStorage across page loads) and shared by the drawer and the cart page.
const KEY = "rea.coupons.v1";
const TTL_MS = 10 * 60 * 1000;

let memory: { at: number; list: DrawerCoupon[] } | null = null;
let pending: Promise<DrawerCoupon[]> | null = null;

function fromStorage(): { at: number; list: DrawerCoupon[] } | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as { at?: unknown; list?: unknown };
    if (typeof data.at === "number" && Array.isArray(data.list)) return { at: data.at, list: data.list as DrawerCoupon[] };
  } catch {
    // unavailable or corrupt storage: fetch again
  }
  return null;
}

/** The cached list right now, or null when nothing fresh is held. */
export function cachedCoupons(): DrawerCoupon[] | null {
  const hit = memory ?? (typeof sessionStorage === "undefined" ? null : fromStorage());
  if (hit && Date.now() - hit.at < TTL_MS) {
    memory = hit;
    return hit.list;
  }
  return null;
}

export function getCoupons(): Promise<DrawerCoupon[]> {
  const hit = cachedCoupons();
  if (hit) return Promise.resolve(hit);
  pending ??= loadDrawerCoupons()
    .then((list) => {
      // an empty answer may be a failure; do not keep it
      if (list.length > 0) {
        memory = { at: Date.now(), list };
        try {
          sessionStorage.setItem(KEY, JSON.stringify(memory));
        } catch {
          // storage full or blocked
        }
      }
      return list;
    })
    .finally(() => {
      pending = null;
    });
  return pending;
}

export function findCoupon(code: string): DrawerCoupon | undefined {
  const key = code.trim().toLowerCase();
  return cachedCoupons()?.find((c) => c.code.toLowerCase() === key);
}
