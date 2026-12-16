import type { NotificationItem, NotificationType } from "@/lib/notifications/backend";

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
  }
}

function formatAmount(totalMinor: number): string {
  const amount = totalMinor / 100;
  const isWhole = amount % 1 === 0;
  const formatted = amount.toLocaleString("th-TH", {
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: isWhole ? 0 : 2,
  });
  return `฿${formatted}`;
}

export function notificationDetail(item: NotificationItem): string {
  const orderPart = `คำสั่งซื้อ #${item.orderNumber}`;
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
  if (item.type === "shipped") {
    return `คำสั่งซื้อ #${item.orderNumber} กำลังเดินทางไปหาคุณ`;
  }
  return notificationDetail(item);
}
