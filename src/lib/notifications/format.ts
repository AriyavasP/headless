import type {
  NotificationCategory,
  NotificationItem,
  NotificationType,
} from "@/lib/notifications/backend";
import { notificationCategory } from "@/lib/notifications/backend";

export function notificationTitle(type: NotificationType): string {
  switch (type) {
    case "payment_success":
      return "ชำระเงินสำเร็จ";
    case "order_received":
      return "ได้รับคำสั่งซื้อแล้ว";
    case "shipped":
      return "จัดส่งแล้ว";
    case "cancelled":
      return "ยกเลิกคำสั่งซื้อ";
    case "refunded":
      return "คืนเงินแล้ว";
    case "processing":
      return "กำลังดำเนินการ";
    case "campaign_new":
      return "แคมเปญใหม่";
    case "campaign_ending":
      return "แคมเปญใกล้หมดเวลา";
    case "coupon":
      return "คูปองใหม่";
    case "system_maintenance":
      return "แจ้งปิดปรับปรุงระบบ";
    case "system_security":
      return "แจ้งเตือนความปลอดภัย";
    case "system_update":
      return "อัปเดตระบบ";
  }
}

export function itemTitle(item: NotificationItem): string {
  return item.title ?? notificationTitle(item.type);
}

export function itemHref(item: NotificationItem): string | null {
  if (notificationCategory(item.type) === "order" && item.orderId !== undefined) {
    return `/account/orders/${item.orderId}/`;
  }
  return item.href ?? null;
}

export function formatAmount(totalMinor: number): string {
  const amount = totalMinor / 100;
  const isWhole = amount % 1 === 0;
  const formatted = amount.toLocaleString("th-TH", {
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: isWhole ? 0 : 2,
  });
  return `฿${formatted}`;
}

export function notificationDetail(item: NotificationItem): string {
  if (notificationCategory(item.type) !== "order") {
    return item.body ?? "";
  }

  const orderPart = `คำสั่งซื้อ #${item.orderNumber ?? ""}`;
  let detail = orderPart;

  if (item.type === "shipped" && item.trackingNumber) {
    const provider = item.trackingProvider ? `${item.trackingProvider} ` : "";
    detail += ` · ${provider}${item.trackingNumber}`;
  } else if (
    item.type === "payment_success" ||
    item.type === "order_received" ||
    item.type === "refunded"
  ) {
    detail += ` · ${formatAmount(item.totalMinor)}`;
  }

  return detail;
}

export function relativeTime(iso: string, now: Date): string {
  const then = new Date(iso);
  const diffMs = now.getTime() - then.getTime();
  const minutes = Math.floor(diffMs / 60000);
  const hours = Math.floor(diffMs / 3600000);
  const days = Math.floor(diffMs / 86400000);

  if (minutes < 1) return "เมื่อสักครู่";
  if (hours < 1) return `${minutes} นาทีที่แล้ว`;
  if (hours < 24) return `${hours} ชั่วโมงที่แล้ว`;
  if (days < 2) return "เมื่อวาน";
  return `${days} วันที่แล้ว`;
}

export function toastMessage(item: NotificationItem): string {
  if (notificationCategory(item.type) !== "order") {
    return item.body ?? itemTitle(item);
  }
  if (item.type === "shipped") {
    return `คำสั่งซื้อ #${item.orderNumber ?? ""} กำลังเดินทางไปหาคุณ`;
  }
  return notificationDetail(item);
}

export function timeLeft(expiresAt: string, now: Date): string | null {
  const expires = new Date(expiresAt);
  const expiresMs = expires.getTime();
  const nowMs = now.getTime();

  if (Number.isNaN(expiresMs) || Number.isNaN(nowMs)) return null;

  const diff = expiresMs - nowMs;
  if (diff <= 0) return null;

  const hourMs = 60 * 60 * 1000;
  const dayMs = 24 * hourMs;

  if (diff < hourMs) {
    const minutes = Math.floor(diff / 60000);
    return `เหลือ ${minutes} นาที`;
  }
  if (diff < dayMs) {
    const hours = Math.floor(diff / hourMs);
    return `เหลือ ${hours} ชั่วโมง`;
  }

  const days = Math.floor(diff / dayMs);
  return `เหลือ ${days} วัน`;
}

export const CATEGORY_LABELS: Record<NotificationCategory, string> = {
  order: "คำสั่งซื้อ",
  campaign: "แคมเปญ",
  system: "ระบบ",
};

export function countByCategory(
  items: NotificationItem[],
): Record<NotificationCategory, { total: number; unread: number }> {
  const counts: Record<NotificationCategory, { total: number; unread: number }> = {
    order: { total: 0, unread: 0 },
    campaign: { total: 0, unread: 0 },
    system: { total: 0, unread: 0 },
  };

  for (const item of items) {
    const category = notificationCategory(item.type);
    counts[category].total += 1;
    if (!item.read) {
      counts[category].unread += 1;
    }
  }

  return counts;
}

export function sortPinned(items: NotificationItem[]): NotificationItem[] {
  const isPinned = (item: NotificationItem): boolean =>
    item.severity === "critical" && item.read === false;

  return [...items].sort((a, b) => {
    if (isPinned(a) && !isPinned(b)) return -1;
    if (!isPinned(a) && isPinned(b)) return 1;
    return 0;
  });
}

export type DayGroup = {
  key: "today" | "yesterday" | "earlier";
  label: string;
  items: NotificationItem[];
};

export function groupByDay(items: NotificationItem[], now: Date): DayGroup[] {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  const buckets: Record<DayGroup["key"], NotificationItem[]> = {
    today: [],
    yesterday: [],
    earlier: [],
  };

  for (const item of items) {
    const date = new Date(item.createdAt);
    const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    let key: DayGroup["key"];

    if (day >= today) {
      key = "today";
    } else if (day.getTime() === yesterday.getTime()) {
      key = "yesterday";
    } else {
      key = "earlier";
    }

    buckets[key].push(item);
  }

  const labels: Record<DayGroup["key"], string> = {
    today: "วันนี้",
    yesterday: "เมื่อวาน",
    earlier: "ก่อนหน้านี้",
  };

  const order: DayGroup["key"][] = ["today", "yesterday", "earlier"];
  const groups: DayGroup[] = [];

  for (const key of order) {
    if (buckets[key].length > 0) {
      groups.push({ key, label: labels[key], items: buckets[key] });
    }
  }

  return groups;
}
