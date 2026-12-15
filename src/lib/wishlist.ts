import { pushWishlistChange } from "@/app/wishlist/sync-actions";

export const WISHLIST_KEY = "rea.wishlist";
export const WISHLIST_EVENT = "rea:wishlist";
export const WISHLIST_ACCOUNT_KEY = "rea.wishlist.account";

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

function writeWishlist(ids: number[]): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(WISHLIST_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage failures
  }
}

function dispatchWishlist(): void {
  if (!isBrowser()) return;
  window.dispatchEvent(new Event(WISHLIST_EVENT));
}

export function readWishlist(): number[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(WISHLIST_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return [...new Set(parsed.filter((id): id is number => Number.isInteger(id) && id > 0))];
  } catch {
    return [];
  }
}

export function replaceWishlist(ids: number[]): void {
  const seen = new Set<number>();
  const next: number[] = [];

  for (const id of ids) {
    if (!Number.isInteger(id) || id <= 0 || seen.has(id)) {
      continue;
    }

    seen.add(id);
    next.push(id);
  }

  writeWishlist(next);
  dispatchWishlist();
}

export function setWishlistAccountLinked(linked: boolean): void {
  if (!isBrowser()) return;
  try {
    if (linked) {
      window.localStorage.setItem(WISHLIST_ACCOUNT_KEY, "1");
    } else {
      window.localStorage.removeItem(WISHLIST_ACCOUNT_KEY);
    }
  } catch {
    // ignore storage failures
  }
}

export function isWishlistAccountLinked(): boolean {
  if (!isBrowser()) return false;
  try {
    return window.localStorage.getItem(WISHLIST_ACCOUNT_KEY) !== null;
  } catch {
    return false;
  }
}

function toggleWishlistLocal(id: number): { saved: boolean; linked: boolean } {
  const ids = readWishlist();
  const index = ids.indexOf(id);
  const saved = index === -1;
  if (saved) ids.push(id);
  else ids.splice(index, 1);
  writeWishlist(ids);
  dispatchWishlist();
  return { saved, linked: isWishlistAccountLinked() };
}

export function toggleWishlist(id: number): boolean {
  if (!Number.isInteger(id) || id <= 0) return false;
  const { saved, linked } = toggleWishlistLocal(id);
  if (linked) {
    void pushWishlistChange(id, saved).catch(() => {});
  }
  return saved;
}

export async function toggleWishlistConfirmed(id: number): Promise<boolean> {
  if (!Number.isInteger(id) || id <= 0) return false;
  const { saved, linked } = toggleWishlistLocal(id);
  if (linked) {
    try {
      await pushWishlistChange(id, saved);
    } catch {
      // ignore sync failures
    }
  }
  return saved;
}

export function removeFromWishlist(id: number): void {
  const ids = readWishlist();
  const next = ids.filter((savedId) => savedId !== id);
  if (next.length === ids.length) return;
  writeWishlist(next);
  dispatchWishlist();
  if (isWishlistAccountLinked()) {
    void pushWishlistChange(id, false).catch(() => {});
  }
}

export function subscribeWishlist(cb: () => void): () => void {
  if (!isBrowser()) return () => {};
  const onWishlistEvent = () => cb();
  const onStorage = () => cb();
  window.addEventListener(WISHLIST_EVENT, onWishlistEvent);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(WISHLIST_EVENT, onWishlistEvent);
    window.removeEventListener("storage", onStorage);
  };
}
