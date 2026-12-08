export const WISHLIST_KEY = "rea.wishlist";
export const WISHLIST_EVENT = "rea:wishlist";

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

export function toggleWishlist(id: number): boolean {
  if (!Number.isInteger(id) || id <= 0) return false;
  const ids = readWishlist();
  const index = ids.indexOf(id);
  const saved = index === -1;
  if (saved) ids.push(id);
  else ids.splice(index, 1);
  writeWishlist(ids);
  dispatchWishlist();
  return saved;
}

export function removeFromWishlist(id: number): void {
  const ids = readWishlist();
  const next = ids.filter((savedId) => savedId !== id);
  if (next.length === ids.length) return;
  writeWishlist(next);
  dispatchWishlist();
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
