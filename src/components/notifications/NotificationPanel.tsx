"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BellIcon, TypeIcon } from "./NotificationIcons";
import { notificationCategory } from "@/lib/notifications/backend";
import type {
  NotificationCategory,
  NotificationItem,
  NotificationSeverity,
} from "@/lib/notifications/backend";
import {
  CATEGORY_LABELS,
  countByCategory,
  formatAmount,
  groupByDay,
  itemHref,
  itemTitle,
  relativeTime,
  sortPinned,
  timeLeft,
} from "@/lib/notifications/format";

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

const categoryTabs: Array<{ key: "all" | NotificationCategory; label: string }> = [
  { key: "all", label: "ทั้งหมด" },
  { key: "order", label: CATEGORY_LABELS.order },
  { key: "campaign", label: CATEGORY_LABELS.campaign },
  { key: "system", label: CATEGORY_LABELS.system },
];

const categoryEmptyMessages: Record<NotificationCategory, string> = {
  order: "ยังไม่มีการแจ้งเตือนคำสั่งซื้อ",
  campaign: "ยังไม่มีแคมเปญใหม่ ติดตามโปรโมชันและคูปองได้ที่นี่",
  system: "ไม่มีประกาศจากระบบ",
};

const severityBarClass: Record<NotificationSeverity, string> = {
  info: "bg-slate-edge",
  warning: "bg-warn",
  critical: "bg-sale",
};

const severityLabel: Record<NotificationSeverity, string> = {
  info: "ข้อมูล",
  warning: "โปรดทราบ",
  critical: "สำคัญ",
};

function CopyButton({
  value,
  idleLabel,
  className,
}: {
  value: string;
  idleLabel: string;
  className: string;
}) {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">("idle");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleCopy = async () => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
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

  const label = copyState === "copied" ? "คัดลอกแล้ว" : copyState === "error" ? "คัดลอกไม่สำเร็จ" : idleLabel;

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={className}
      aria-live="polite"
    >
      {label}
    </button>
  );
}

function TrackingSlip({ item }: { item: NotificationItem }) {
  const trackingNumber = item.trackingNumber ?? "";

  return (
    <div className="pl-[68px] pr-5 pb-3.5">
      <div className="rounded-media bg-white p-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted">{item.trackingProvider || "เลขพัสดุ"}</p>
            <p className="text-base font-semibold text-ink tabular-nums break-all select-all">
              {trackingNumber}
            </p>
          </div>
          <CopyButton
            value={trackingNumber}
            idleLabel="คัดลอก"
            className="h-8 rounded-pill border border-navy px-3 text-xs font-medium text-navy hover:bg-navy hover:text-white focus-visible:outline-2 outline-navy"
          />
        </div>
      </div>
    </div>
  );
}

function NotificationRow({
  item,
  now,
  onRead,
  onNavigate,
}: {
  item: NotificationItem;
  now: Date;
  onRead(item: NotificationItem): void;
  onNavigate(): void;
}) {
  const category = notificationCategory(item.type);
  const href = itemHref(item);
  const severity: NotificationSeverity =
    item.severity ?? (item.type === "system_security" ? "warning" : "info");
  const expiresText = item.expiresAt ? timeLeft(item.expiresAt, now) : null;
  const backgroundClass = item.read ? "bg-white" : "bg-sky-soft";

  const handleReadClick = () => {
    if (!item.read) {
      onRead(item);
    }
  };

  const handleLinkClick = () => {
    handleReadClick();
    onNavigate();
  };

  const rowClassName =
    "flex items-start gap-3 px-5 py-3.5 hover:bg-hover-grey focus-visible:outline-2 focus-visible:-outline-offset-2 outline-navy";

  const rowContent = (
    <>
      <TypeIcon type={item.type} className="shrink-0" severity={item.severity} />
      {category === "order" && (
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <span
              className={
                item.read
                  ? "text-sm font-medium text-body"
                  : "text-sm font-semibold text-ink"
              }
            >
              {itemTitle(item)}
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
      )}
      {category === "campaign" && (
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <span className="text-sm font-semibold text-ink">{itemTitle(item)}</span>
            <span className="text-xs text-muted whitespace-nowrap">
              {relativeTime(item.createdAt, now)}
            </span>
          </div>
          {item.body && (
            <p className="mt-0.5 line-clamp-2 text-[13px] text-body">{item.body}</p>
          )}
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-sale-badge">
              {CATEGORY_LABELS.campaign}
            </span>
            {expiresText && (
              <span className="text-xs font-medium text-sale-badge">{expiresText}</span>
            )}
          </div>
        </div>
      )}
      {category === "system" && (
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <span
              className={
                item.read
                  ? "text-sm font-medium text-body"
                  : "text-sm font-semibold text-ink"
              }
            >
              {itemTitle(item)}
            </span>
            <span className="flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs text-muted">
              <span
                className={
                  severity === "critical"
                    ? "text-xs font-semibold text-sale"
                    : "text-xs"
                }
              >
                {severityLabel[severity]}
              </span>
              <span>{relativeTime(item.createdAt, now)}</span>
            </span>
          </div>
          {item.body && (
            <p className="mt-0.5 line-clamp-3 text-[13px] text-body">{item.body}</p>
          )}
        </div>
      )}
    </>
  );

  return (
    <li className={`relative ${backgroundClass}`}>
      {category === "system" ? (
        <div
          aria-hidden="true"
          className={`absolute left-0 inset-y-0 w-[3px] ${severityBarClass[severity]}`}
        />
      ) : !item.read ? (
        <div
          aria-hidden="true"
          className="absolute left-0 inset-y-0 w-[3px] bg-navy"
        />
      ) : null}
      {href ? (
        <Link href={href} onClick={handleLinkClick} className={rowClassName}>
          {rowContent}
        </Link>
      ) : (
        <div onClick={handleReadClick} className={rowClassName}>
          {rowContent}
        </div>
      )}
      {category === "order" && item.type === "shipped" && item.trackingNumber && (
        <TrackingSlip item={item} />
      )}
      {category === "campaign" && item.couponCode && (
        <div className="pl-[68px] pr-5 pb-3.5">
          <div className="inline-flex max-w-full flex-wrap items-center gap-2 rounded-[7px] border border-dashed border-sale-badge/60 bg-white px-3 py-2 font-mono text-ink tabular-nums">
            <span className="text-sm font-semibold break-all">{item.couponCode}</span>
            <CopyButton
              value={item.couponCode}
              idleLabel="คัดลอกโค้ด"
              className="h-8 shrink-0 rounded-pill border border-sale-badge px-3 text-xs font-medium text-sale-badge hover:bg-sale-badge hover:text-white focus-visible:outline-2 outline-navy"
            />
          </div>
        </div>
      )}
    </li>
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
  const [tab, setTab] = useState<"all" | NotificationCategory>("all");
  const [unreadOnly, setUnreadOnly] = useState(initialFilter === "unread");

  const counts = countByCategory(items);
  const categoryItems =
    tab === "all" ? items : items.filter((item) => notificationCategory(item.type) === tab);
  const filteredItems = unreadOnly
    ? categoryItems.filter((item) => !item.read)
    : categoryItems;

  const sortedFilteredItems = sortPinned(filteredItems);
  const importantItems = sortedFilteredItems.filter(
    (item) => item.severity === "critical" && !item.read,
  );
  const restItems = sortedFilteredItems.filter(
    (item) => !(item.severity === "critical" && !item.read),
  );
  const groups = groupByDay(restItems, now);

  const activeCategoryHasItems =
    tab === "all" ? items.length > 0 : counts[tab].total > 0;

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

        {status === "ready" && (
          <>
            <div className="px-[30px] pb-2">
              <div className="flex gap-2 overflow-x-auto whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {categoryTabs.map(({ key, label }) => {
                  const selected = tab === key;
                  const unreadCount = key === "all" ? 0 : counts[key].unread;
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setTab(key)}
                      className={`inline-flex min-h-9 shrink-0 items-center justify-center rounded-pill px-4 text-sm focus-visible:outline-2 outline-navy ${
                        selected
                          ? "bg-navy font-semibold text-white"
                          : "bg-light-grey text-body"
                      }`}
                    >
                      {label}
                      {key !== "all" && unreadCount > 0 && (
                        <span
                          className={`ml-1.5 inline-flex min-w-5 items-center justify-center rounded-pill px-1.5 text-[11px] leading-5 text-white ${
                            key === "campaign" ? "bg-sale-badge" : "bg-navy"
                          }`}
                        >
                          {unreadCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex justify-end px-[30px] pb-3">
              <button
                type="button"
                aria-pressed={unreadOnly}
                onClick={() => setUnreadOnly((prev) => !prev)}
                className={`inline-flex min-h-8 items-center gap-2 rounded-pill px-1 text-xs focus-visible:outline-2 outline-navy ${
                  unreadOnly ? "text-navy" : "text-body"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`inline-flex h-5 w-9 items-center rounded-pill p-0.5 transition-colors duration-200 motion-reduce:transition-none ${
                    unreadOnly ? "bg-navy" : "bg-light-grey"
                  }`}
                >
                  <span
                    className={`h-4 w-4 rounded-full bg-white transition-transform duration-200 motion-reduce:transition-none ${
                      unreadOnly ? "translate-x-4" : "translate-x-0"
                    }`}
                  />
                </span>
                เฉพาะที่ยังไม่อ่าน
              </button>
            </div>
          </>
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

        {status === "ready" && items.length === 0 && tab === "all" && (
          <div className="flex flex-col items-center justify-center py-10 px-6 text-center">
            <div className="h-16 w-16 rounded-full bg-sky-soft flex items-center justify-center">
              <BellIcon className="h-6 w-6 text-navy" />
            </div>
            <p className="mt-3 font-semibold text-ink">ยังไม่มีการแจ้งเตือน</p>
            <p className="mt-1 text-sm text-muted">เมื่อคำสั่งซื้อของคุณมีความคืบหน้า จะแสดงที่นี่</p>
          </div>
        )}

        {status === "ready" && tab !== "all" && counts[tab].total === 0 && (
          <div className="flex flex-col items-center justify-center py-10 px-6 text-center">
            <div className="h-16 w-16 rounded-full bg-sky-soft flex items-center justify-center">
              <BellIcon className="h-6 w-6 text-navy" />
            </div>
            <p className="mt-3 font-semibold text-ink">{categoryEmptyMessages[tab]}</p>
          </div>
        )}

        {status === "ready" && activeCategoryHasItems && filteredItems.length === 0 && (
          <div className="flex flex-col items-center justify-center py-10 px-6 text-center">
            <div className="h-16 w-16 rounded-full bg-sky-soft flex items-center justify-center">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-6 w-6 text-navy" aria-hidden="true">
                <path d="M20 6L9 17l-5-5" />
              </svg>
            </div>
            <p className="mt-3 font-semibold text-ink">อ่านครบแล้ว</p>
            <button
              type="button"
              onClick={() => {
                setTab("all");
                setUnreadOnly(false);
              }}
              className="mt-4 text-sm text-navy hover:underline focus-visible:outline-2 outline-navy"
            >
              ดูทั้งหมด
            </button>
          </div>
        )}

        {status === "ready" && filteredItems.length > 0 && (
          <ul>
            {importantItems.length > 0 && (
              <li key="important">
                <h3 className="sticky top-0 z-10 bg-page px-5 py-1.5 text-xs font-medium text-muted">
                  สำคัญ
                </h3>
                <ul className="">
                  {importantItems.map((item) => (
                    <NotificationRow
                      key={item.id}
                      item={item}
                      now={now}
                      onRead={onRead}
                      onNavigate={onNavigate}
                    />
                  ))}
                </ul>
              </li>
            )}
            {groups.map((group) => (
              <li key={group.key}>
                <h3 className="sticky top-0 z-10 bg-page px-5 py-1.5 text-xs font-medium text-muted">
                  {group.label}
                </h3>
                <ul className="">
                  {group.items.map((item) => (
                    <NotificationRow
                      key={item.id}
                      item={item}
                      now={now}
                      onRead={onRead}
                      onNavigate={onNavigate}
                    />
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Footer */}
      {items.length > 0 && (tab === "all" || tab === "order") && (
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
