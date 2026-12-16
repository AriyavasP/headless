const STORAGE_KEY = "rea:recently-viewed";
const MAX_ITEMS = 15;

function isValidId(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

export function readRecentlyViewed(): number[] {
  if (typeof window === "undefined") return [];

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const seen = new Set<number>();
    const ids: number[] = [];

    for (const value of parsed) {
      if (!isValidId(value) || seen.has(value)) continue;
      seen.add(value);
      ids.push(value);
      if (ids.length === MAX_ITEMS) break;
    }

    return ids;
  } catch {
    return [];
  }
}

export function recordRecentlyViewed(id: number): void {
  if (!isValidId(id) || typeof window === "undefined") return;

  try {
    const current = readRecentlyViewed();
    const next = [id, ...current.filter((value) => value !== id)].slice(0, MAX_ITEMS);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage failures.
  }
}
