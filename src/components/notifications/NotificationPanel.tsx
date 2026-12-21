"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BellIcon, TypeIcon } from "./NotificationIcons";
import {
  notificationTitle,
  relativeTime,
  formatAmount,
  groupByDay,
} from "@/lib/notifications/format";
import type { NotificationItem } from "@/lib/notifications/backend";

type NotificationPanelProps = {
  status: "loading" | "error" | "ready";
  items: NotificationItem[];
  unread: number;
  now: Date;
  onMarkAllRead(): void;
  markingAll: boolean;
  onRetry(): void;
  onNavigate(): void;
  onClose(): void;
  onRead(item: NotificationItem): void;
  initialFilter?: "all" | "unread";
};

function TrackingSlip({ item }: { item: NotificationItem }) {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">("idle");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleCopy = async () => {
    if (!item.trackingNumber) return;
    try {
      await navigator.clipboard.writeText(item.trackingNumber);
      setCopyState("copied");
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopyState("idle"), 2000);
    } catch {
      setCopyState("error");
    }
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const label = copyState === "copied" ? "คัดลอกแล้ว" : copyState === "error" ? "คัดลอกไม่สำเร็จ" : "คัดลอก";

  return (
    <div className="pl-[68px] pr-5 pb-3.5">
      <div className="rounded-media bg-white p-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted">{item.trackingProvider || "เลขพัสดุ"}</p>
            <p className="text-base font-semibold text-ink tabular-nums break-all select-all">
              {item.trackingNumber}
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="h-8 rounded-pill border border-navy px-3 text-xs font-medium text-navy hover:bg-navy hover:text-white"
            aria-live="polite"
          >
            {label}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function NotificationPanel({
  status,
  items,
  unread,
  now,
  onMarkAllRead,
  markingAll,
  onRetry,
  onNavigate,
  onClose,
  onRead,
  initialFilter = "all",
}: NotificationPanelProps) {
  const [filter, setFilter] = useState<"all" | "unread">(initialFilter);

  const filteredItems = filter === "all" ? items : items.filter((item) => !item.read);
  const groups = groupByDay(filteredItems, now);

  const showFilter = status === "ready" && items.length > 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Header */}
      <div className="shrink-0 border-b border-border">
        <div className="flex items-center justify-between px-[30px] py-[15px]">
          <div className="min-w-0">
            <h2 id="notification-heading" className="font-head text-[18px] font-semibold text-navy">
              การแจ้งเตือน
            </h2>
            {status === "ready" && unread > 0 && (
              <p className="text-xs text-muted mt-0.5">ยังไม่อ่าน {unread} รายการ</p>
            )}
            {status === "ready" && unread === 0 && items.length > 0 && (
              <p className="text-xs text-muted mt-0.5">อ่านครบแล้ว</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {unread > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                disabled={markingAll}
                className="h-8 rounded-pill border border-navy px-3 text-xs text-navy hover:bg-navy hover:text-white disabled:opacity-50 focus-visible:outline-2 outline-navy"
              >
                {markingAll ? "กำลังบันทึก" : "อ่านทั้งหมด"}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดการแจ้งเตือน"
              className="-my-3 -mr-3 flex size-11 items-center justify-center text-navy focus-visible:outline-2 outline-navy"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-5 w-5" aria-hidden="true">
                <path d="M18 6L6 18" />
                <path d="M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Filter */}
        {showFilter && (
          <div className="mx-[30px] mb-3 flex rounded-pill bg-light-grey p-1">
            <button
              type="button"
              aria-pressed={filter === "all"}
              onClick={() => setFilter("all")}
              className={`h-8 flex-1 rounded-pill text-sm focus-visible:outline-2 outline-navy ${
                filter === "all" ? "bg-navy text-white font-semibold" : "text-body"
              }`}
            >
              ทั้งหมด
            </button>
            <button
              type="button"
              aria-pressed={filter === "unread"}
              onClick={() => setFilter("unread")}
              className={`h-8 flex-1 rounded-pill text-sm focus-visible:outline-2 outline-navy ${
                filter === "unread" ? "bg-navy text-white font-semibold" : "text-body"
              }`}
            >
              ยังไม่อ่าน{unread > 0 ? ` ${unread}` : ""}
            </button>
          </div>
        )}
      </div>

      {/* List area */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
        {status === "loading" && (
          <div role="status" className="flex flex-col items-center justify-center py-12">
            <div className="h-16 w-16 rounded-full bg-sky-soft flex items-center justify-center">
              <BellIcon className="h-8 w-8 text-navy notif-ring-loop" />
            </div>
            <p className="mt-3 text-sm text-muted">กำลังโหลดการแจ้งเตือน</p>
          </div>
        )}

        {status === "error" && (
          <div className="flex flex-col items-center justify-center py-10 px-6 text-center">
            <p className="font-semibold text-ink">โหลดการแจ้งเตือนไม่สำเร็จ</p>
            <p className="mt-1 text-sm text-muted">ตรวจสอบการเชื่อมต่อแล้วลองอีกครั้ง</p>
            <button
              type="button"
              onClick={onRetry}
              className="mt-4 min-h-9 rounded-pill bg-navy px-6 text-sm font-medium text-white focus-visible:outline-2 outline-navy"
            >
              ลองอีกครั้ง
            </button>
          </div>
        )}

        {status === "ready" && items.length === 0 && (
          <div className="flex flex-col items-center justify-center py-10 px-6 text-center">
            <div className="h-16 w-16 rounded-full bg-sky-soft flex items-center justify-center">
              <BellIcon className="h-6 w-6 text-navy" />
            </div>
            <p className="mt-3 font-semibold text-ink">ยังไม่มีการแจ้งเตือน</p>
            <p className="mt-1 text-sm text-muted">เมื่อคำสั่งซื้อของคุณมีความคืบหน้า จะแสดงที่นี่</p>
          </div>
        )}

        {status === "ready" && items.length > 0 && filteredItems.length === 0 && (
          <div className="flex flex-col items-center justify-center py-10 px-6 text-center">
            <div className="h-16 w-16 rounded-full bg-applied-soft flex items-center justify-center">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-6 w-6 text-applied-ink" aria-hidden="true">
                <path d="M20 6L9 17l-5-5" />
              </svg>
            </div>
            <p className="mt-3 font-semibold text-ink">อ่านครบแล้ว</p>
            <button
              type="button"
              onClick={() => setFilter("all")}
              className="mt-4 text-sm text-navy hover:underline focus-visible:outline-2 outline-navy"
            >
              ดูทั้งหมด
            </button>
          </div>
        )}

        {status === "ready" && filteredItems.length > 0 && (
          <ul>
            {groups.map((group) => (
              <li key={group.key}>
                <h3 className="sticky top-0 z-10 bg-page px-5 py-1.5 text-xs font-medium text-muted">
                  {group.label}
                </h3>
                <ul className="">
                  {group.items.map((item) => (
                    <li
                      key={item.id}
                      className={`relative ${item.read ? "bg-white" : "bg-sky-soft"}`}
                    >
                      {!item.read && (
                        <div
                          aria-hidden="true"
                          className="absolute left-0 inset-y-0 w-[3px] bg-navy"
                        />
                      )}
                      <Link
                        href={`/account/orders/${item.orderId}/`}
                        onClick={() => {
                          if (!item.read) {
                            onRead(item);
                          }
                          onNavigate();
                        }}
                        className="flex items-start gap-3 px-5 py-3.5 hover:bg-hover-grey focus-visible:outline-2 focus-visible:-outline-offset-2 outline-navy"
                      >
                        <TypeIcon type={item.type} className="shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <span
                              className={
                                item.read
                                  ? "text-sm font-medium text-body"
                                  : "text-sm font-semibold text-ink"
                              }
                            >
                              {notificationTitle(item.type)}
                            </span>
                            <span className="text-xs text-muted whitespace-nowrap">
                              {relativeTime(item.createdAt, now)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 mt-0.5">
                            <span className="text-[13px] text-muted">
                              คำสั่งซื้อ #{item.orderNumber}
                            </span>
                            {(item.type === "payment_success" ||
                              item.type === "order_received" ||
                              item.type === "refunded") && (
                              <span className="text-sm font-semibold text-ink tabular-nums">
                                {formatAmount(item.totalMinor)}
                              </span>
                            )}
                          </div>
                        </div>
                      </Link>
                      {item.type === "shipped" && item.trackingNumber && (
                        <TrackingSlip item={item} />
                      )}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Footer */}
      {items.length > 0 && (
        <div className="p-3">
          <Link
            href="/account/orders/"
            onClick={onNavigate}
            className="flex min-h-10 items-center justify-center rounded-pill bg-light-grey text-sm font-medium text-navy hover:bg-hover-grey focus-visible:outline-2 outline-navy"
          >
            ดูคำสั่งซื้อทั้งหมด
          </Link>
        </div>
      )}
    </div>
  );
}
