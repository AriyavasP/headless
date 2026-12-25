import { describe, it, expect } from "vitest";
import { notificationCategory } from "./backend";
import type { NotificationItem } from "./backend";
import { countByCategory, itemHref, sortPinned, timeLeft } from "./format";

function makeItem(overrides: Partial<NotificationItem>): NotificationItem {
  return {
    id: 1,
    type: "payment_success",
    totalMinor: 0,
    createdAt: "2025-03-01T00:00:00.000Z",
    read: false,
    ...overrides,
  };
}

describe("notificationCategory", () => {
  it("maps campaign types", () => {
    expect(notificationCategory("campaign_new")).toBe("campaign");
    expect(notificationCategory("campaign_ending")).toBe("campaign");
    expect(notificationCategory("coupon")).toBe("campaign");
  });

  it("maps system types", () => {
    expect(notificationCategory("system_maintenance")).toBe("system");
    expect(notificationCategory("system_security")).toBe("system");
    expect(notificationCategory("system_update")).toBe("system");
  });

  it("maps order types", () => {
    expect(notificationCategory("payment_success")).toBe("order");
    expect(notificationCategory("order_received")).toBe("order");
    expect(notificationCategory("shipped")).toBe("order");
    expect(notificationCategory("cancelled")).toBe("order");
    expect(notificationCategory("refunded")).toBe("order");
    expect(notificationCategory("processing")).toBe("order");
  });
});

describe("itemHref", () => {
  it("returns order path when orderId is present", () => {
    const item = makeItem({
      type: "shipped",
      orderId: 42,
      href: "/fallback",
    });
    expect(itemHref(item)).toBe("/account/orders/42/");
  });

  it("falls back to href when an order has no orderId", () => {
    const item = makeItem({
      type: "shipped",
      href: "/fallback",
    });
    expect(itemHref(item)).toBe("/fallback");
  });

  it("returns href for non-order items and null when absent", () => {
    expect(itemHref(makeItem({ type: "campaign_new", href: "/promos" }))).toBe("/promos");
    expect(itemHref(makeItem({ type: "system_update" }))).toBeNull();
  });
});

describe("timeLeft", () => {
  const now = new Date("2025-03-01T00:00:00.000Z");

  it("formats minutes, hours, and days", () => {
    const minutesLater = new Date(now.getTime() + 30 * 60000).toISOString();
    const hoursLater = new Date(now.getTime() + 2 * 3600000).toISOString();
    const daysLater = new Date(now.getTime() + 3 * 86400000).toISOString();

    expect(timeLeft(minutesLater, now)).toBe("เหลือ 30 นาที");
    expect(timeLeft(hoursLater, now)).toBe("เหลือ 2 ชั่วโมง");
    expect(timeLeft(daysLater, now)).toBe("เหลือ 3 วัน");
  });

  it("returns null for expired or invalid values", () => {
    const expired = new Date(now.getTime() - 1000).toISOString();
    expect(timeLeft(expired, now)).toBeNull();
    expect(timeLeft(now.toISOString(), now)).toBeNull();
    expect(timeLeft("not-a-date", now)).toBeNull();
  });
});

describe("countByCategory", () => {
  it("counts total and unread per category", () => {
    const items: NotificationItem[] = [
      makeItem({ id: 1, type: "payment_success", read: false }),
      makeItem({ id: 2, type: "shipped", read: true }),
      makeItem({ id: 3, type: "coupon", read: false }),
      makeItem({ id: 4, type: "system_update", read: true }),
      makeItem({ id: 5, type: "system_security", read: false }),
    ];

    expect(countByCategory(items)).toEqual({
      order: { total: 2, unread: 1 },
      campaign: { total: 1, unread: 1 },
      system: { total: 2, unread: 1 },
    });
  });
});

describe("sortPinned", () => {
  it("puts unread critical items first and preserves order otherwise", () => {
    const items: NotificationItem[] = [
      makeItem({ id: 1, severity: "critical", read: false }),
      makeItem({ id: 2, severity: "info", read: false }),
      makeItem({ id: 3, severity: "warning", read: false }),
      makeItem({ id: 4, severity: "critical", read: true }),
      makeItem({ id: 5, severity: "critical", read: false }),
      makeItem({ id: 6, read: false }),
    ];

    const sorted = sortPinned(items);
    expect(sorted.map((item) => item.id)).toEqual([1, 5, 2, 3, 4, 6]);
    expect(items.map((item) => item.id)).toEqual([1, 2, 3, 4, 5, 6]);
  });
});
