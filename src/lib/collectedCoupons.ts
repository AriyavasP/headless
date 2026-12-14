import { pushCollectedCoupon } from "@/app/cart/coupon-sync-actions";

export const COLLECTED_COUPONS_KEY = "rea.collectedCoupons";
export const COLLECTED_COUPONS_EVENT = "rea:collected-coupons";
export const COUPONS_ACCOUNT_KEY = "rea.coupons.account";

const CODE_PATTERN = /^[^\p{Cc}]{1,64}$/u;

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

function writeCollectedCoupons(codes: string[]): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(COLLECTED_COUPONS_KEY, JSON.stringify(codes));
  } catch {
    // ignore storage failures
  }
}

function dispatchCollectedCoupons(): void {
  if (!isBrowser()) return;
  window.dispatchEvent(new Event(COLLECTED_COUPONS_EVENT));
}

export function readCollectedCoupons(): string[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(COLLECTED_COUPONS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const codes: string[] = [];

    for (const value of parsed) {
      if (typeof value !== "string" || !CODE_PATTERN.test(value) || seen.has(value)) {
        continue;
      }

      seen.add(value);
      codes.push(value);
    }

    return codes;
  } catch {
    return [];
  }
}

export function replaceCollectedCoupons(codes: string[]): void {
  const seen = new Set<string>();
  const next: string[] = [];

  for (const code of codes) {
    if (typeof code !== "string" || !CODE_PATTERN.test(code) || seen.has(code)) {
      continue;
    }

    seen.add(code);
    next.push(code);
  }

  writeCollectedCoupons(next);
  dispatchCollectedCoupons();
}

export function collectCoupon(code: string): void {
  if (typeof code !== "string" || !CODE_PATTERN.test(code)) {
    return;
  }

  const codes = readCollectedCoupons();
  const nextCodes = Array.from(new Set([...codes, code]));
  writeCollectedCoupons(nextCodes);
  dispatchCollectedCoupons();

  if (isCouponsAccountLinked()) {
    void pushCollectedCoupon(code).catch(() => {});
  }
}

export async function collectCouponSynced(code: string): Promise<boolean> {
  if (typeof code !== "string" || !CODE_PATTERN.test(code)) {
    return false;
  }

  const codes = readCollectedCoupons();
  const nextCodes = Array.from(new Set([...codes, code]));
  writeCollectedCoupons(nextCodes);
  dispatchCollectedCoupons();

  if (!isCouponsAccountLinked()) {
    return false;
  }

  try {
    await pushCollectedCoupon(code);
    return true;
  } catch {
    return false;
  }
}

export function setCouponsAccountLinked(linked: boolean): void {
  if (!isBrowser()) return;
  try {
    if (linked) {
      window.localStorage.setItem(COUPONS_ACCOUNT_KEY, "1");
    } else {
      window.localStorage.removeItem(COUPONS_ACCOUNT_KEY);
    }
  } catch {
    // ignore storage failures
  }
}

export function isCouponsAccountLinked(): boolean {
  if (!isBrowser()) return false;
  try {
    return window.localStorage.getItem(COUPONS_ACCOUNT_KEY) !== null;
  } catch {
    return false;
  }
}

export function subscribeCollectedCoupons(cb: () => void): () => void {
  if (!isBrowser()) return () => {};
  const onCollectedEvent = () => cb();
  const onStorage = () => cb();
  window.addEventListener(COLLECTED_COUPONS_EVENT, onCollectedEvent);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(COLLECTED_COUPONS_EVENT, onCollectedEvent);
    window.removeEventListener("storage", onStorage);
  };
}
