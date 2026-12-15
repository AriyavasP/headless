import { pushWishlistChange } from "@/app/wishlist/sync-actions";

export const WISHLIST_KEY = "rea.wishlist";
export const WISHLIST_EVENT = "rea:wishlist";
export const WISHLIST_ACCOUNT_KEY = "rea.wishlist.account";
export const WISHLIST_ADDED_AT_KEY = "rea.wishlist.addedAt";

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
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

export function readWishlistAddedAt(): Record<number, string> {
  if (!isBrowser()) return {};
  try {
    const raw = window.localStorage.getItem(WISHLIST_ADDED_AT_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return {};
    const map: Record<number, string> = {};
    for (const [key, value] of Object.entries(parsed)) {
      const id = Number(key);
      if (Number.isInteger(id) && id > 0 && typeof value === "string") {
        map[id] = value;
      }
    }
    return map;
  } catch {
    return {};
  }
}

function writeWishlistAddedAt(map: Record<number, string>): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(WISHLIST_ADDED_AT_KEY, JSON.stringify(map));
  } catch {
    // ignore storage failures
  }
}

function setAddedAtLocal(id: number): void {
  const map = readWishlistAddedAt();
  if (map[id]) return;
  map[id] = new Date().toISOString();
  writeWishlistAddedAt(map);
}

function setAddedAtFromServer(id: number, addedAt: string): void {
  const map = readWishlistAddedAt();
  map[id] = addedAt;
  writeWishlistAddedAt(map);
}

function removeAddedAt(id: number): void {
  const map = readWishlistAddedAt();
  if (!(id in map)) return;
  delete map[id];
  writeWishlistAddedAt(map);
}

function pruneAddedAt(ids: number[]): void {
  const validIds = new Set(ids);
  const map = readWishlistAddedAt();
  let changed = false;
  for (const key of Object.keys(map)) {
    const id = Number(key);
    if (!validIds.has(id)) {
      delete map[id];
      changed = true;
    }
  }
  if (changed) writeWishlistAddedAt(map);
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
  pruneAddedAt(next);
  dispatchWishlist();
}

export function updateWishlistAddedAt(items: { id: number; addedAt: string }[]): void {
  for (const item of items) {
    if (
      Number.isInteger(item.id) &&
      item.id > 0 &&
      typeof item.addedAt === "string" &&
      item.addedAt.length > 0
    ) {
      setAddedAtFromServer(item.id, item.addedAt);
    }
  }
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
  if (saved) {
    ids.push(id);
    writeWishlist(ids);
    setAddedAtLocal(id);
  } else {
    ids.splice(index, 1);
    writeWishlist(ids);
    removeAddedAt(id);
  }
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
  removeAddedAt(id);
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
