"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import {
  subscribeShellState,
  getShellState,
  getServerShellState,
} from "@/lib/shellState";
import {
  loadNotifications,
  markAllNotificationsRead,
  getNotificationSocket,
} from "@/app/notifications/actions";
import type { NotificationItem, NotificationList } from "@/lib/notifications/backend";
import {
  notificationTitle,
  notificationDetail,
  relativeTime,
  toastMessage,
} from "@/lib/notifications/format";
import { connectNotificationSocket } from "@/lib/notifications/socket";
import { pickToast } from "@/lib/notifications/toast-pick";

const linkClassName =
  "relative flex h-10 w-10 items-center justify-center text-ink transition-colors duration-200 hover:text-sky focus-visible:text-sky after:absolute after:-inset-0.5 after:content-[''] lg:after:hidden";

function BellIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </svg>
  );
}

function TypeIcon({ type, className }: { type: NotificationItem["type"]; className?: string }) {
  const common = "h-9 w-9 rounded-full flex items-center justify-center";
  switch (type) {
    case "shipped":
      return (
        <span className={`${common} bg-sky-soft text-navy ${className ?? ""}`}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-5 w-5">
            <path d="M1 3h15v13H1z" />
            <path d="M16 8h4l3 3v5h-7V8z" />
            <circle cx="5.5" cy="18.5" r="2.5" />
            <circle cx="18.5" cy="18.5" r="2.5" />
          </svg>
        </span>
      );
    case "payment_success":
    case "order_received":
      return (
        <span className={`${common} bg-applied-soft text-applied-ink ${className ?? ""}`}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-5 w-5">
            <path d="M20 6L9 17l-5-5" />
          </svg>
        </span>
      );
    case "refunded":
      return (
        <span className={`${common} bg-slate-bg text-slate-ink ${className ?? ""}`}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-5 w-5">
            <path d="M19 12H5" />
            <path d="M12 19l-7-7 7-7" />
          </svg>
        </span>
      );
    case "cancelled":
      return (
        <span className={`${common} bg-light-grey text-icon-grey ${className ?? ""}`}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-5 w-5">
            <path d="M18 6L6 18" />
            <path d="M6 6l12 12" />
          </svg>
        </span>
      );
  }
}

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const mql = window.matchMedia(query);
    const handler = () => setMatches(mql.matches);
    handler();
    mql.addEventListener("change", handler);
    return () => mql.removeEventListener("change", handler);
  }, [query]);
  return matches;
}

function NotificationBellInner() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [toastItem, setToastItem] = useState<NotificationItem | null>(null);
  const [toastVisible, setToastVisible] = useState(false);
  const [toastProgress, setToastProgress] = useState(1);
  const [loading, setLoading] = useState(true);
  const [isSocketConnected, setIsSocketConnected] = useState(false);

  const pathname = usePathname();
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const panelRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const progressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mountedRef = useRef(true);
  const stopSocketRef = useRef<(() => void) | null>(null);
  const toastItemRef = useRef<NotificationItem | null>(null);
  const toastPendingVisibilityRef = useRef(false);

  const readLastToastId = () => {
    try {
      const value = window.localStorage.getItem("rea_last_toast_id");
      return value ? Number.parseInt(value, 10) || 0 : 0;
    } catch {
      return 0;
    }
  };

  const storeLastToastId = (id: number) => {
    try {
      const current = readLastToastId();
      if (id > current) {
        window.localStorage.setItem("rea_last_toast_id", String(id));
      }
    } catch {
      // ignore storage errors
    }
  };

  const startToastTimers = useCallback(() => {
    if (!toastItemRef.current) return;
    setToastProgress(1);
    if (progressTimerRef.current) clearTimeout(progressTimerRef.current);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    progressTimerRef.current = setTimeout(() => {
      setToastProgress(0);
    }, 10);
    toastTimerRef.current = setTimeout(() => {
      setToastVisible(false);
      setToastItem(null);
      setToastProgress(1);
      toastItemRef.current = null;
    }, 6000);
  }, []);

  const closePanel = useCallback(() => {
    setIsOpen(false);
  }, []);

  const showToast = useCallback((item: NotificationItem) => {
    setToastItem(item);
    setToastVisible(true);
    setToastProgress(1);
    toastItemRef.current = item;
    storeLastToastId(item.id);
    if (document.visibilityState === "visible") {
      startToastTimers();
    } else {
      toastPendingVisibilityRef.current = true;
    }
  }, [startToastTimers]);

  const reloadNotifications = useCallback(async () => {
    if (!mountedRef.current) return;
    setLoading(true);
    const data = await loadNotifications();
    if (!mountedRef.current) return;
    if (data) {
      setNotifications(data.items);
      setUnread(data.unread);
      const lastId = readLastToastId();
      const now = Date.now();
      const item = pickToast(data.items, lastId, now);
      if (item && !isOpen) {
        showToast(item);
      }
    }
    setLoading(false);
  }, [isOpen, showToast]);

  const handleMarkAllRead = useCallback(async () => {
    const data = await markAllNotificationsRead();
    if (!mountedRef.current || !data) return;
    setNotifications(data.items);
    setUnread(data.unread);
  }, []);

  const handleNotification = useCallback((item: NotificationItem) => {
    if (!mountedRef.current) return;
    setNotifications((prev) => {
      const exists = prev.some((n) => n.id === item.id);
      if (exists) return prev;
      const newList = [item, ...prev].slice(0, 20);
      return newList;
    });
    setUnread((prev) => prev + 1);
    if (!isOpen) {
      showToast(item);
    }
  }, [isOpen, showToast]);

  const handleSocketReady = useCallback(() => {
    setIsSocketConnected(true);
    reloadNotifications();
  }, [reloadNotifications]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (stopSocketRef.current) stopSocketRef.current();
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (progressTimerRef.current) clearTimeout(progressTimerRef.current);
    };
  }, []);

  // initial load
  useEffect(() => {
    reloadNotifications();
  }, [reloadNotifications]);

  // socket connection
  useEffect(() => {
    const stop = connectNotificationSocket({
      getSocket: getNotificationSocket,
      onReady: handleSocketReady,
      onNotification: handleNotification,
    });
    stopSocketRef.current = stop;
    return () => {
      stop();
      stopSocketRef.current = null;
    };
  }, [handleSocketReady, handleNotification]);

  // reload on visibility change and every 60s while visible
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        reloadNotifications();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    intervalRef.current = setInterval(() => {
      if (document.visibilityState === "visible") {
        reloadNotifications();
      }
    }, 60000);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [reloadNotifications]);

  // start pending toast timers when document becomes visible
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        if (toastPendingVisibilityRef.current) {
          toastPendingVisibilityRef.current = false;
          startToastTimers();
        }
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [startToastTimers]);

  // close on route change
  useEffect(() => {
    closePanel();
  }, [pathname, closePanel]);

  // close on escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closePanel();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, closePanel]);

  // click outside
  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (isDesktop && panelRef.current && !panelRef.current.contains(e.target as Node)) {
        closePanel();
      }
      if (!isDesktop && sheetRef.current && !sheetRef.current.contains(e.target as Node)) {
        closePanel();
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen, isDesktop, closePanel]);

  const togglePanel = () => setIsOpen((prev) => !prev);

  const unreadDisplay = unread > 9 ? "9+" : unread > 0 ? String(unread) : null;

  const renderPanel = (isDesktopView: boolean) => {
    const content = (
      <>
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <h2 className="font-semibold text-ink text-base">การแจ้งเตือน</h2>
          {unread > 0 && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="text-sm text-navy hover:underline"
            >
              อ่านทั้งหมดแล้ว
            </button>
          )}
        </div>
        <div className="max-h-[400px] overflow-y-auto">
          {notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 px-6 text-center">
              <BellIcon className="h-12 w-12 text-icon-grey" />
              <p className="mt-3 font-semibold text-ink">ยังไม่มีการแจ้งเตือน</p>
              <p className="mt-1 text-sm text-muted">เมื่อคำสั่งซื้อของคุณมีความคืบหน้า จะแสดงที่นี่</p>
            </div>
          ) : (
            <ul>
              {notifications.map((item) => (
                <li key={item.id}>
                  <Link
                    href={`/account/orders/${item.orderId}/`}
                    onClick={closePanel}
                    className={`flex items-start gap-3 px-4 py-3 hover:bg-hover-grey ${
                      !item.read ? "bg-sky-soft" : ""
                    }`}
                  >
                    <TypeIcon type={item.type} className="shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-semibold text-ink">
                          {notificationTitle(item.type)}
                        </span>
                        <span className="text-xs text-muted whitespace-nowrap flex items-center gap-1">
                          {relativeTime(item.createdAt, new Date())}
                          {!item.read && <span className="h-2 w-2 rounded-full bg-sky"></span>}
                        </span>
                      </div>
                      <p className="text-[13px] text-body mt-0.5">{notificationDetail(item)}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        {notifications.length > 0 && (
          <div className="border-t border-border p-3 text-center">
            <Link
              href="/account/orders/"
              onClick={closePanel}
              className="text-sm text-navy hover:underline"
            >
              ดูคำสั่งซื้อทั้งหมด
            </Link>
          </div>
        )}
      </>
    );

    if (isDesktopView) {
      return (
        <div
          ref={panelRef}
          className="absolute right-0 mt-2 w-[360px] bg-white border border-border rounded-[10px] z-50"
        >
          {content}
        </div>
      );
    }

    return createPortal(
      <div className="fixed inset-0 z-50">
        <div className="absolute inset-0 bg-ink/25" onClick={closePanel} />
        <div
          ref={sheetRef}
          className="absolute bottom-0 left-0 right-0 bg-white rounded-t-[16px] max-h-[75dvh] overflow-y-auto"
        >
          <div className="flex justify-center pt-2 pb-1">
            <div className="w-9 h-1 rounded-pill bg-slate-edge" />
          </div>
          {content}
        </div>
      </div>,
      document.body,
    );
  };

  const renderToast = () => {
    if (!toastVisible || !toastItem || isOpen) return null;
    return createPortal(
      <div
        role="status"
        aria-live="polite"
        className="fixed top-[80px] right-4 left-4 sm:left-auto sm:w-[360px] z-50 bg-white border border-border rounded-[10px] overflow-hidden"
      >
        <div className="p-4 flex items-start gap-3">
          <TypeIcon type={toastItem.type} className="shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <span className="text-sm font-semibold text-ink">
                {notificationTitle(toastItem.type)}
              </span>
              <button
                type="button"
                onClick={() => setToastVisible(false)}
                className="text-muted hover:text-ink"
                aria-label="ปิด"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-4 w-4">
                  <path d="M18 6L6 18" />
                  <path d="M6 6l12 12" />
                </svg>
              </button>
            </div>
            <p className="text-[13px] text-body mt-0.5">{toastMessage(toastItem)}</p>
            <Link
              href={`/account/orders/${toastItem.orderId}/`}
              onClick={() => setToastVisible(false)}
              className="text-sm text-navy hover:underline mt-1 inline-block"
            >
              ดูรายละเอียด
            </Link>
          </div>
        </div>
        <div
          className="h-[2px] bg-sky transition-width duration-[6000ms] ease-linear"
          style={{ width: `${toastProgress * 100}%` }}
        />
      </div>,
      document.body,
    );
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={togglePanel}
        aria-label={`การแจ้งเตือน${unread > 0 ? ` (${unread})` : ""}`}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        data-notification-bell
        className={`${linkClassName} ${isOpen ? "bg-sky-soft rounded-pill" : ""}`}
      >
        <BellIcon className="h-5 w-5" />
        {unreadDisplay && (
          <span className="absolute right-0 top-[5px] h-[18px] min-w-[18px] rounded-full bg-ticket-red text-white text-[10px] flex items-center justify-center px-0.5">
            {unreadDisplay}
          </span>
        )}
      </button>
      {isOpen && renderPanel(isDesktop)}
      {renderToast()}
    </div>
  );
}

export function NotificationBell() {
  const state = useSyncExternalStore(subscribeShellState, getShellState, getServerShellState);

  useEffect(() => {
    if (state !== null && state.user) {
      document.documentElement.setAttribute("data-signed-in", "");
    } else if (state !== null) {
      document.documentElement.removeAttribute("data-signed-in");
    }
  }, [state]);

  if (state === null) {
    return (
      <button
        type="button"
        aria-hidden="true"
        tabIndex={-1}
        className="relative h-10 w-10 items-center justify-center text-ink hidden [html[data-signed-in]_&]:flex"
      >
        <BellIcon className="h-5 w-5" />
      </button>
    );
  }

  if (!state.user) {
    return null;
  }

  return <NotificationBellInner />;
}
