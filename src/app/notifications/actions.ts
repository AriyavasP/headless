"use server";

import { readSessionToken } from "@/lib/auth/auth-session";
import {
  fetchNotifications,
  markNotificationsRead,
  markNotificationRead as markNotificationReadBackend,
  notificationTicket,
  type NotificationList,
} from "@/lib/notifications/backend";

export async function loadNotifications(): Promise<NotificationList | null> {
  const token = await readSessionToken();
  if (!token) return null;
  return fetchNotifications(token);
}

export async function markAllNotificationsRead(): Promise<NotificationList | null> {
  const token = await readSessionToken();
  if (!token) return null;
  return markNotificationsRead(token);
}

export async function markNotificationRead(id: number): Promise<NotificationList | null> {
  if (!Number.isInteger(id) || id <= 0) return null;
  const token = await readSessionToken();
  if (!token) return null;
  return markNotificationReadBackend(token, id);
}

export async function getNotificationSocket(): Promise<
  { ok: true; url: string; ticket: string } | { ok: false }
> {
  const token = await readSessionToken();
  if (!token) return { ok: false };

  const ticket = await notificationTicket(token);
  if (!ticket) return { ok: false };

  const configured = process.env.WS_NOTIFICATIONS_URL?.trim();
  let url: string;
  if (configured) {
    url = configured;
  } else if (process.env.NODE_ENV !== "production") {
    url = "ws://localhost:8080/ws/notifications";
  } else {
    url = "/ws/notifications";
  }

  return { ok: true, url, ticket };
}
