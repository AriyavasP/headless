import type { NotificationItem } from "./backend";

const TOAST_MAX_AGE_MS = 30 * 60 * 1000;

export function pickToast(
  items: NotificationItem[],
  lastId: number,
  now: number,
): NotificationItem | null {
  const candidates = items.filter(
    (item) =>
      !item.read &&
      item.id > lastId &&
      now - new Date(item.createdAt).getTime() < TOAST_MAX_AGE_MS &&
      now - new Date(item.createdAt).getTime() >= 0,
  );

  if (candidates.length === 0) {
    return null;
  }

  // Return the newest item (largest id)
  return candidates.reduce((newest, item) => (item.id > newest.id ? item : newest));
}
