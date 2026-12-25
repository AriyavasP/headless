import type { NotificationItem } from "./backend";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function ago(now: Date, ms: number): string {
  return new Date(now.getTime() - ms).toISOString();
}

function later(now: Date, ms: number): string {
  return new Date(now.getTime() + ms).toISOString();
}

export function previewItems(now: Date): NotificationItem[] {
  return [
    {
      id: 1,
      orderId: 3021,
      orderNumber: "1577-3021",
      type: "payment_success",
      totalMinor: 129000,
      createdAt: ago(now, 3 * MINUTE),
      read: false,
    },
    {
      id: 2,
      type: "system_security",
      totalMinor: 0,
      title: "พบการเข้าสู่ระบบจากอุปกรณ์ใหม่",
      body: "ถ้าไม่ใช่คุณ กรุณาเปลี่ยนรหัสผ่านทันที",
      href: "/account/",
      severity: "critical",
      createdAt: ago(now, 5 * MINUTE),
      read: false,
    },
    {
      id: 3,
      type: "campaign_new",
      totalMinor: 0,
      title: "Boxing Day Sale เริ่มแล้ว",
      body: "ลดสูงสุด 50% ทั้งร้าน ถึงเที่ยงคืนวันที่ 28 ธ.ค.",
      href: "/products/",
      createdAt: ago(now, 20 * MINUTE),
      read: false,
    },
    {
      id: 4,
      type: "campaign_ending",
      totalMinor: 0,
      title: "โปรสิ้นปีเหลืออีกไม่นาน",
      body: "สินค้าลดราคาในตะกร้าของคุณหมดเขตเร็ว ๆ นี้",
      href: "/cart/",
      expiresAt: later(now, 5 * HOUR),
      createdAt: ago(now, HOUR),
      read: false,
    },
    {
      id: 5,
      orderId: 3020,
      orderNumber: "1577-3020",
      type: "shipped",
      totalMinor: 89000,
      trackingProvider: "Flash Express",
      trackingNumber: "TH012345678A",
      createdAt: ago(now, 2 * HOUR),
      read: false,
    },
    {
      id: 6,
      type: "system_maintenance",
      totalMinor: 0,
      title: "ปิดปรับปรุงระบบชำระเงิน",
      body: "วันที่ 27 ธ.ค. 02:00 ถึง 04:00 น. ไม่สามารถชำระเงินได้ชั่วคราว",
      severity: "warning",
      createdAt: ago(now, 3 * HOUR),
      read: false,
    },
    {
      id: 7,
      orderId: 3018,
      orderNumber: "1577-3018",
      type: "order_received",
      totalMinor: 129000,
      createdAt: ago(now, DAY),
      read: true,
    },
    {
      id: 8,
      type: "coupon",
      totalMinor: 0,
      title: "คูปองส่วนลด 200 บาท",
      body: "ใช้ได้เมื่อซื้อครบ 1,500 บาท",
      couponCode: "NY200",
      expiresAt: later(now, 9 * DAY),
      href: "/account/coupons/",
      createdAt: ago(now, DAY + HOUR),
      read: true,
    },
    {
      id: 9,
      orderId: 3012,
      orderNumber: "1577-3012",
      type: "refunded",
      totalMinor: 45000,
      createdAt: ago(now, 3 * DAY),
      read: true,
    },
    {
      id: 10,
      type: "system_update",
      totalMinor: 0,
      title: "เพิ่มการติดตามพัสดุแบบเรียลไทม์",
      body: "ดูสถานะจัดส่งได้ในหน้าคำสั่งซื้อ",
      href: "/account/orders/",
      severity: "info",
      createdAt: ago(now, 4 * DAY),
      read: true,
    },
    {
      id: 11,
      orderId: 3007,
      orderNumber: "1577-3007",
      type: "cancelled",
      totalMinor: 59000,
      createdAt: ago(now, 5 * DAY),
      read: true,
    },
    {
      id: 12,
      orderId: 3005,
      orderNumber: "1577-3005",
      type: "processing",
      totalMinor: 159000,
      createdAt: ago(now, 6 * DAY),
      read: true,
    },
  ];
}
