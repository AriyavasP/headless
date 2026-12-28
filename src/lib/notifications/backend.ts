const DEFAULT_BACKEND_URL = "http://localhost:8080";

type JsonRecord = Record<string, unknown>;

export type NotificationType =
  | "payment_success"
  | "order_received"
  | "shipped"
  | "cancelled"
  | "refunded"
  | "processing"
  | "campaign_new"
  | "campaign_ending"
  | "coupon"
  | "system_maintenance"
  | "system_security"
  | "system_update";

export type NotificationCategory = "order" | "campaign" | "system";

export type NotificationSeverity = "info" | "warning" | "critical";

export type NotificationItem = {
  id: number;
  orderId?: number;
  orderNumber?: string;
  type: NotificationType;
  totalMinor: number;
  trackingProvider?: string;
  trackingNumber?: string;
  createdAt: string;
  read: boolean;
  title?: string;
  body?: string;
  href?: string;
  couponCode?: string;
  expiresAt?: string;
  severity?: NotificationSeverity;
};

export type NotificationList = {
  unread: number;
  items: NotificationItem[];
};

function backendUrl(path: string): string {
  const base = process.env.BACKEND_URL?.trim() || DEFAULT_BACKEND_URL;
  return new URL(path, base).toString();
}

function buildHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const headers: Record<string, string> = { ...extra };
  const apiKey = process.env.BACKEND_API_KEY;
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  return headers;
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isBoolean(value: unknown): value is boolean {
  return typeof value === "boolean";
}

function isNotificationType(value: unknown): value is NotificationType {
  return (
    typeof value === "string" &&
    [
      "payment_success",
      "order_received",
      "shipped",
      "cancelled",
      "refunded",
      "processing",
      "campaign_new",
      "campaign_ending",
      "coupon",
      "system_maintenance",
      "system_security",
      "system_update",
    ].includes(value)
  );
}

function isOrderType(type: NotificationType): boolean {
  return (
    type === "payment_success" ||
    type === "order_received" ||
    type === "shipped" ||
    type === "cancelled" ||
    type === "refunded" ||
    type === "processing"
  );
}

function isSeverity(value: unknown): value is NotificationSeverity {
  return value === "info" || value === "warning" || value === "critical";
}

function isValidNotificationHref(value: string): boolean {
  if (!value.startsWith("/") || value.startsWith("//")) return false;
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (value[i] === "\\" || code <= 0x1f || code === 0x7f) return false;
  }
  return true;
}

export function notificationCategory(type: NotificationType): NotificationCategory {
  if (type === "campaign_new" || type === "campaign_ending" || type === "coupon") {
    return "campaign";
  }
  if (type === "system_maintenance" || type === "system_security" || type === "system_update") {
    return "system";
  }
  return "order";
}

function applyOptionalNotificationFields(data: JsonRecord, item: NotificationItem): boolean {
  if ("title" in data && data.title !== undefined) {
    if (!isString(data.title)) return false;
    item.title = data.title;
  }
  if ("body" in data && data.body !== undefined) {
    if (!isString(data.body)) return false;
    item.body = data.body;
  }
  if ("href" in data && data.href !== undefined) {
    if (!isString(data.href) || !isValidNotificationHref(data.href)) return false;
    item.href = data.href;
  }
  if ("couponCode" in data && data.couponCode !== undefined) {
    if (!isString(data.couponCode)) return false;
    item.couponCode = data.couponCode;
  }
  if ("expiresAt" in data && data.expiresAt !== undefined) {
    if (!isString(data.expiresAt)) return false;
    item.expiresAt = data.expiresAt;
  }
  if ("severity" in data && data.severity !== undefined) {
    if (!isSeverity(data.severity)) return false;
    item.severity = data.severity;
  }
  return true;
}

function readNotificationItem(data: unknown): NotificationItem | null {
  if (!isRecord(data)) return null;

  const id = data.id;
  const type = data.type;
  const createdAt = data.createdAt;
  const read = data.read;

  if (
    !isPositiveInteger(id) ||
    !isNotificationType(type) ||
    !isString(createdAt) ||
    createdAt.length === 0 ||
    !isBoolean(read)
  ) {
    return null;
  }

  if (isOrderType(type)) {
    const orderId = data.orderId;
    const orderNumber = data.orderNumber;
    const totalMinor = data.totalMinor;

    if (
      !isPositiveInteger(orderId) ||
      !isString(orderNumber) ||
      orderNumber.length === 0 ||
      !isNonNegativeInteger(totalMinor)
    ) {
      return null;
    }

    const item: NotificationItem = {
      id,
      orderId,
      orderNumber,
      type,
      totalMinor,
      createdAt,
      read,
    };

    if ("trackingProvider" in data && data.trackingProvider !== undefined) {
      if (!isString(data.trackingProvider)) return null;
      item.trackingProvider = data.trackingProvider;
    }
    if ("trackingNumber" in data && data.trackingNumber !== undefined) {
      if (!isString(data.trackingNumber)) return null;
      item.trackingNumber = data.trackingNumber;
    }

    if (!applyOptionalNotificationFields(data, item)) return null;
    return item;
  }

  const title = data.title;
  if (!isString(title) || title.length === 0) return null;

  let totalMinor = 0;
  if (data.totalMinor !== undefined) {
    if (!isNonNegativeInteger(data.totalMinor)) return null;
    totalMinor = data.totalMinor;
  }

  const item: NotificationItem = {
    id,
    type,
    totalMinor,
    title,
    createdAt,
    read,
  };

  if (!applyOptionalNotificationFields(data, item)) return null;

  if (
    (type === "system_maintenance" ||
      type === "system_security" ||
      type === "system_update") &&
    item.severity === undefined
  ) {
    item.severity = type === "system_security" ? "warning" : "info";
  }

  return item;
}

function readNotificationList(data: unknown): NotificationList | null {
  if (!isRecord(data)) return null;

  const unread = data.unread;
  const items = data.items;

  if (!isNonNegativeInteger(unread)) return null;
  if (!Array.isArray(items)) return null;

  const parsedItems: NotificationItem[] = [];
  for (const item of items) {
    const parsed = readNotificationItem(item);
    if (!parsed) return null;
    parsedItems.push(parsed);
  }

  return { unread, items: parsedItems };
}

async function requestNotifications(
  path: string,
  token: string,
  method: "GET" | "POST",
): Promise<NotificationList | null> {
  if (!token) return null;

  try {
    const response = await fetch(backendUrl(path), {
      method,
      headers: buildHeaders({
        "Session-Token": token,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) return null;

    const data = await response.json().catch(() => null);
    return readNotificationList(data);
  } catch {
    return null;
  }
}

export async function fetchNotifications(token: string): Promise<NotificationList | null> {
  return requestNotifications("/api/notifications", token, "GET");
}

export async function markNotificationsRead(token: string): Promise<NotificationList | null> {
  return requestNotifications("/api/notifications/read", token, "POST");
}

export async function markNotificationRead(
  token: string,
  id: number,
): Promise<NotificationList | null> {
  if (!token || !isPositiveInteger(id)) return null;
  return requestNotifications(`/api/notifications/${id}/read`, token, "POST");
}

export async function notificationTicket(token: string): Promise<string | null> {
  if (!token) return null;

  try {
    const response = await fetch(backendUrl("/api/notifications/ws-ticket"), {
      method: "POST",
      headers: buildHeaders({
        "Session-Token": token,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) return null;

    const data = await response.json().catch(() => null);
    if (!isRecord(data) || typeof data.ticket !== "string" || data.ticket.length === 0) {
      return null;
    }
    return data.ticket;
  } catch {
    return null;
  }
}
