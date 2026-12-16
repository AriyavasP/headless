import { describe, it, expect } from "vitest";
import { pickToast } from "./toast-pick";
import type { NotificationItem } from "./backend";

function createItem(overrides: Partial<NotificationItem> = {}): NotificationItem {
  const base: NotificationItem = {
    id: 1,
    orderId: 1,
    orderNumber: "1",
    type: "order_received",
    totalMinor: 0,
    createdAt: new Date().toISOString(),
    read: false,
  };
  return { ...base, ...overrides };
}

describe("pickToast", () => {
  const now = new Date("2025-01-01T00:00:00Z").getTime();

  it("returns null for empty array", () => {
    expect(pickToast([], 0, now)).toBeNull();
  });

  it("returns null when all items are read", () => {
    const items = [createItem({ id: 1, read: true })];
    expect(pickToast(items, 0, now)).toBeNull();
  });

  it("returns null when item id is not greater than lastId", () => {
    const items = [createItem({ id: 5 })];
    expect(pickToast(items, 5, now)).toBeNull();
  });

  it("returns null when item is older than 30 minutes", () => {
    const oldDate = new Date(now - 31 * 60 * 1000).toISOString();
    const items = [createItem({ id: 1, createdAt: oldDate })];
    expect(pickToast(items, 0, now)).toBeNull();
  });

  it("returns the newest eligible item", () => {
    const recent = new Date(now - 5 * 60 * 1000).toISOString();
    const older = new Date(now - 25 * 60 * 1000).toISOString();
    const items = [
      createItem({ id: 2, createdAt: older, read: false }),
      createItem({ id: 3, createdAt: recent, read: false }),
      createItem({ id: 1, createdAt: recent, read: false }),
    ];
    const result = pickToast(items, 0, now);
    expect(result?.id).toBe(3);
  });

  it("ignores items with id <= lastId even if unread and recent", () => {
    const recent = new Date(now - 1 * 60 * 1000).toISOString();
    const items = [
      createItem({ id: 4, createdAt: recent, read: false }),
      createItem({ id: 2, createdAt: recent, read: false }),
    ];
    expect(pickToast(items, 4, now)).toBeNull();
  });
});
