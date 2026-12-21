const ORDER_STATUS_LABELS: Record<string, string> = {
  pending: "รอชำระเงิน",
  processing: "กำลังดำเนินการ",
  "on-hold": "รอตรวจสอบการชำระเงิน",
  completed: "ชำระเงินสำเร็จ",
  cancelled: "ยกเลิก",
  refunded: "คืนเงินแล้ว",
  failed: "ชำระเงินไม่สำเร็จ",
  "checkout-draft": "ฉบับร่าง",
};

export function orderStatusLabel(status: string, fallback: string): string {
  const normalized = status.trim().toLowerCase().replace(/^wc-/, "");
  return ORDER_STATUS_LABELS[normalized] ?? fallback;
}
