import { describe, it, expect } from "vitest";
import { groupByDay } from "./format";
import type { NotificationItem } from "./backend";

function createItem(overrides: Partial<NotificationItem> = {}): NotificationItem {
  const base: NotificationItem = {
    id: 1,
    orderId: 1,
    orderNumber: "1",
    type: "order_received",
    totalMinor: 0,
    createdAt: new Date(2025, 0, 1, 12).toISOString(),
    read: false,
  };
  return { ...base, ...overrides };
}

describe("groupByDay", () => {
  it("groups items into today, yesterday, and earlier", () => {
    const now = new Date(2025, 1, 15, 10); // Feb 15, 2025
    const items = [
      createItem({ id: 1, createdAt: new Date(2025, 1, 15, 8).toISOString() }),
      createItem({ id: 2, createdAt: new Date(2025, 1, 14, 23).toISOString() }),
      createItem({ id: 3, createdAt: new Date(2025, 1, 13, 12).toISOString() }),
    ];
    const groups = groupByDay(items, now);
    expect(groups).toHaveLength(3);
    expect(groups[0].key).toBe("today");
    expect(groups[0].items.map((i) => i.id)).toEqual([1]);
    expect(groups[1].key).toBe("yesterday");
    expect(groups[1].items.map((i) => i.id)).toEqual([2]);
    expect(groups[2].key).toBe("earlier");
    expect(groups[2].items.map((i) => i.id)).toEqual([3]);
  });

  it("preserves input order within each group", () => {
    const now = new Date(2025, 1, 15, 10);
    const items = [
      createItem({ id: 5, createdAt: new Date(2025, 1, 15, 9).toISOString() }),
      createItem({ id: 2, createdAt: new Date(2025, 1, 15, 8).toISOString() }),
      createItem({ id: 8, createdAt: new Date(2025, 1, 15, 10).toISOString() }),
    ];
    const groups = groupByDay(items, now);
    expect(groups).toHaveLength(1);
    expect(groups[0].items.map((i) => i.id)).toEqual([5, 2, 8]);
  });

  it("drops empty groups", () => {
    const now = new Date(2025, 1, 15, 10);
    const items = [createItem({ id: 1, createdAt: new Date(2025, 1, 15, 8).toISOString() })];
    const groups = groupByDay(items, now);
    expect(groups).toHaveLength(1);
    expect(groups[0].key).toBe("today");
  });

  it("treats future timestamps as today", () => {
    const now = new Date(2025, 1, 15, 10);
    const future = new Date(2025, 1, 16, 1).toISOString();
    const items = [createItem({ id: 1, createdAt: future })];
    const groups = groupByDay(items, now);
    expect(groups).toHaveLength(1);
    expect(groups[0].key).toBe("today");
  });

  it("handles month boundary correctly", () => {
    const now = new Date(2025, 2, 1, 0); // Mar 1
    const yesterday = new Date(2025, 1, 28, 23).toISOString();
    const earlier = new Date(2025, 1, 27, 12).toISOString();
    const items = [
      createItem({ id: 1, createdAt: yesterday }),
      createItem({ id: 2, createdAt: earlier }),
    ];
    const groups = groupByDay(items, now);
    expect(groups).toHaveLength(2);
    expect(groups[0].key).toBe("yesterday");
    expect(groups[0].items.map((i) => i.id)).toEqual([1]);
    expect(groups[1].key).toBe("earlier");
    expect(groups[1].items.map((i) => i.id)).toEqual([2]);
  });

  it("merges non-adjacent buckets into single groups in order", () => {
    const now = new Date(2025, 1, 15, 10);
    const items = [
      createItem({ id: 1, createdAt: new Date(2025, 1, 13, 12).toISOString() }),
      createItem({ id: 2, createdAt: new Date(2025, 1, 15, 8).toISOString() }),
      createItem({ id: 3, createdAt: new Date(2025, 1, 12, 12).toISOString() }),
    ];
    const groups = groupByDay(items, now);
    expect(groups).toHaveLength(2);
    expect(groups[0].key).toBe("today");
    expect(groups[0].items.map((i) => i.id)).toEqual([2]);
    expect(groups[1].key).toBe("earlier");
    expect(groups[1].items.map((i) => i.id)).toEqual([1, 3]);
  });
});
