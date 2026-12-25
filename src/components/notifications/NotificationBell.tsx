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
  markNotificationRead,
  getNotificationSocket,
} from "@/app/notifications/actions";
import type { NotificationItem } from "@/lib/notifications/backend";
import {
  itemHref,
  itemTitle,
  toastMessage,
} from "@/lib/notifications/format";
import { connectNotificationSocket } from "@/lib/notifications/socket";
import { pickToast } from "@/lib/notifications/toast-pick";
import { BellIcon, TypeIcon } from "./NotificationIcons";
import NotificationPanel from "./NotificationPanel";
import "./notifications.css";

const linkClassName =
  "relative flex h-10 w-10 items-center justify-center text-ink transition-colors duration-200 hover:text-sky focus-visible:text-sky after:absolute after:-inset-0.5 after:content-[''] lg:after:hidden";

function readLastToastId(): number {
  try {
    const value = window.localStorage.getItem("rea_last_toast_id");
    return value ? Number.parseInt(value, 10) || 0 : 0;
  } catch {
    return 0;
  }
}

function storeLastToastId(id: number) {
  try {
    const current = readLastToastId();
    if (id > current) {
      window.localStorage.setItem("rea_last_toast_id", String(id));
    }
  } catch {
    // ignore storage errors
  }
}

function NotificationBellInner() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [toastItem, setToastItem] = useState<NotificationItem | null>(null);
  const [toastVisible, setToastVisible] = useState(false);
  const [toastProgress, setToastProgress] = useState(1);
  const [status, setStatus] = useState<"loading" | "error" | "ready">("loading");
  const [markingAll, setMarkingAll] = useState(false);

  const pathname = usePathname();
  const bellButtonRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const progressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mountedRef = useRef(true);
  const stopSocketRef = useRef<(() => void) | null>(null);
  const toastItemRef = useRef<NotificationItem | null>(null);
  const toastPendingVisibilityRef = useRef(false);
  const isOpenRef = useRef(isOpen);
  const readItemsRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    if (progressTimerRef.current) clearTimeout(progressTimerRef.current);
    toastPendingVisibilityRef.current = false;
    toastItemRef.current = null;
    setToastVisible(false);
    setToastItem(null);
    setToastProgress(1);
  }, []);

  const startToastTimers = useCallback(() => {
    if (!toastItemRef.current) return;
    setToastProgress(1);
    if (progressTimerRef.current) clearTimeout(progressTimerRef.current);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    progressTimerRef.current = setTimeout(() => {
      setToastProgress(0);
    }, 10);
    toastTimerRef.current = setTimeout(() => {
      dismissToast();
    }, 6000);
  }, [dismissToast]);

  const pauseToast = useCallback(() => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    if (progressTimerRef.current) clearTimeout(progressTimerRef.current);
    setToastProgress(1);
  }, []);

  const resumeToast = useCallback(() => {
    startToastTimers();
  }, [startToastTimers]);

  const showToast = useCallback(
    (item: NotificationItem) => {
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
    },
    [startToastTimers],
  );

  const closePanel = useCallback((returnFocus = false) => {
    setIsOpen(false);
    if (returnFocus) {
      bellButtonRef.current?.focus();
    }
  }, []);

  const reloadNotifications = useCallback(
    async (setLoadingState = false) => {
      if (!mountedRef.current) return;
      if (setLoadingState) {
        setStatus("loading");
      }
      const data = await loadNotifications().catch(() => null);
      if (!mountedRef.current) return;
      if (data) {
        setNotifications(data.items);
        setUnread(data.unread);
        setStatus("ready");
        const lastId = readLastToastId();
        const now = Date.now();
        const item = pickToast(data.items, lastId, now);
        if (item && !isOpenRef.current) {
          showToast(item);
        }
      } else if (setLoadingState) {
        setStatus("error");
      }
      // If setLoadingState false and data null, keep current status (ready or error)
    },
    [showToast],
  );

  const onRetry = useCallback(() => {
    reloadNotifications(true);
  }, [reloadNotifications]);

  const handleMarkAllRead = useCallback(async () => {
    setMarkingAll(true);
    try {
      const data = await markAllNotificationsRead();
      if (!mountedRef.current || !data) return;
      setNotifications(data.items);
      setUnread(data.unread);
    } finally {
      if (mountedRef.current) {
        setMarkingAll(false);
      }
    }
  }, []);

  const handleRead = useCallback(async (item: NotificationItem) => {
    if (!mountedRef.current || item.read) return;
    let didOptimistic = false;
    // Optimistic update: mark item read and decrement unread, but avoid double decrement.
    if (!readItemsRef.current.has(item.id)) {
      readItemsRef.current.add(item.id);
      didOptimistic = true;
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, read: true } : n)),
      );
      setUnread((prev) => Math.max(0, prev - 1));
    }
    try {
      const data = await markNotificationRead(item.id);
      if (!mountedRef.current) return;
      if (data) {
        setNotifications(data.items);
        setUnread(data.unread);
        // Server response may have updated state; no need to keep tracking.
        readItemsRef.current.delete(item.id);
      } else if (didOptimistic) {
        // Revert optimistic update on null response.
        setNotifications((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, read: false } : n)),
        );
        setUnread((prev) => prev + 1);
        readItemsRef.current.delete(item.id);
      }
    } catch {
      if (didOptimistic) {
        // Revert optimistic update on error.
        setNotifications((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, read: false } : n)),
        );
        setUnread((prev) => prev + 1);
        readItemsRef.current.delete(item.id);
      }
    }
  }, []);

  const handleNotification = useCallback(
    (item: NotificationItem) => {
      if (!mountedRef.current) return;
      setNotifications((prev) => {
        const exists = prev.some((n) => n.id === item.id);
        if (exists) return prev;
        return [item, ...prev].slice(0, 20);
      });
      setUnread((prev) => prev + 1);
      if (!isOpenRef.current) {
        showToast(item);
      }
    },
    [showToast],
  );

  const handleSocketReady = useCallback(() => {
    reloadNotifications(false);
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
    reloadNotifications(true);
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
        reloadNotifications(false);
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    intervalRef.current = setInterval(() => {
      if (document.visibilityState === "visible") {
        reloadNotifications(false);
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
    closePanel(false);
  }, [pathname, closePanel]);

  // close on escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closePanel(true);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, closePanel]);

  // no page scroll while open
  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  // Tab loop inside the drawer
  useEffect(() => {
    if (!isOpen) return;
    const sheet = sheetRef.current;
    if (!sheet) return;
    const focusableSelector =
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
    const handleTab = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const focusableElements = Array.from(
        sheet.querySelectorAll<HTMLElement>(focusableSelector),
      ).filter((el) => !el.hasAttribute("disabled"));
      if (focusableElements.length === 0) return;
      const first = focusableElements[0];
      const last = focusableElements[focusableElements.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === sheet)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handleTab);
    return () => document.removeEventListener("keydown", handleTab);
  }, [isOpen]);

  // focus the drawer on open
  useEffect(() => {
    if (isOpen) sheetRef.current?.focus();
  }, [isOpen]);

  const togglePanel = () => setIsOpen((prev) => !prev);

  const unreadDisplay = unread > 9 ? "9+" : unread > 0 ? String(unread) : null;

  // Same shell as the cart drawer. It stays mounted so that closing slides it out too.
  const renderDrawer = () =>
    createPortal(
      <div data-open={isOpen} className="group/drawer">
        <div
          aria-hidden="true"
          onClick={() => closePanel(true)}
          className="fixed inset-0 z-[60] bg-black/50 opacity-0 transition-opacity duration-300 motion-reduce:transition-none group-data-[open=false]/drawer:pointer-events-none group-data-[open=true]/drawer:opacity-100"
        />
        <div
          ref={sheetRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-labelledby="notification-heading"
          inert={!isOpen}
          className="fixed top-0 right-0 z-[61] flex h-dvh w-full max-w-[480px] translate-x-full flex-col bg-white border-l border-border transition-transform duration-[600ms] ease-[cubic-bezier(0.7,0,0.2,1)] motion-reduce:transition-none group-data-[open=true]/drawer:translate-x-0"
        >
          <NotificationPanel
            status={status}
            items={notifications}
            unread={unread}
            now={new Date()}
            onMarkAllRead={handleMarkAllRead}
            markingAll={markingAll}
            onRetry={onRetry}
            onNavigate={() => closePanel(false)}
            onClose={() => closePanel(true)}
            onRead={handleRead}
          />
        </div>
      </div>,
      document.body,
    );

  const renderToast = () => {
    if (!toastVisible || !toastItem || isOpen) return null;
    const toastHref = itemHref(toastItem);
    const toastContent = (
      <>
        <TypeIcon type={toastItem.type} className="shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <span className="text-sm font-semibold text-ink">
              {itemTitle(toastItem)}
            </span>
          </div>
          <p className="text-[13px] text-body mt-0.5">{toastMessage(toastItem)}</p>
        </div>
      </>
    );
    const handleToastClick = () => {
      if (toastItem && !toastItem.read) {
        handleRead(toastItem);
      }
      dismissToast();
    };
    return createPortal(
      <div
        role="status"
        aria-live="polite"
        className="fixed top-[120px] right-4 left-4 sm:left-auto sm:w-[360px] z-50 bg-white border border-border rounded-[10px] overflow-hidden"
        onMouseEnter={pauseToast}
        onMouseLeave={resumeToast}
        onFocusCapture={pauseToast}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) {
            resumeToast();
          }
        }}
      >
        <div className="flex items-start gap-3 p-4">
          {toastHref ? (
            <Link
              href={toastHref}
              onClick={handleToastClick}
              className="flex items-start gap-3 min-w-0 flex-1"
            >
              {toastContent}
            </Link>
          ) : (
            <div
              onClick={handleToastClick}
              className="flex items-start gap-3 min-w-0 flex-1"
            >
              {toastContent}
            </div>
          )}
          <button
            type="button"
            onClick={() => dismissToast()}
            className="flex h-10 w-10 shrink-0 items-center justify-center text-muted hover:text-ink"
            aria-label="ปิด"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-5 w-5" aria-hidden="true">
              <path d="M18 6L6 18" />
              <path d="M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div
          className="h-[2px] bg-sky transition-width duration-[6000ms] ease-linear motion-reduce:hidden"
          style={{ width: `${toastProgress * 100}%` }}
        />
      </div>,
      document.body,
    );
  };

  return (
    <div className="relative">
      <button
        ref={bellButtonRef}
        type="button"
        onClick={togglePanel}
        aria-label={`การแจ้งเตือน${unread > 0 ? ` (${unread})` : ""}`}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        data-notification-bell
        className={linkClassName}
      >
        <BellIcon
          className={`h-5 w-5${
            isOpen
              ? status === "loading"
                ? " notif-ring-loop"
                : " notif-ring"
              : ""
          }`}
        />
        {unreadDisplay && (
          <span className="absolute right-0 top-[5px] h-[18px] min-w-[18px] rounded-full bg-ticket-red text-white text-[10px] flex items-center justify-center px-0.5">
            {unreadDisplay}
          </span>
        )}
      </button>
      {renderDrawer()}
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
