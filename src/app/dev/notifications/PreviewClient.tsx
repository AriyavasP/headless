"use client";

import { useState } from "react";
import NotificationPanel from "@/components/notifications/NotificationPanel";
import "@/components/notifications/notifications.css";
import type { NotificationItem } from "@/lib/notifications/backend";
import { previewItems } from "@/lib/notifications/preview-fixtures";

type PreviewStatus = "ready" | "loading" | "error";

const statusOptions: Array<{ value: PreviewStatus; label: string }> = [
  { value: "ready", label: "ปกติ" },
  { value: "loading", label: "กำลังโหลด" },
  { value: "error", label: "โหลดไม่สำเร็จ" },
];

const pillBaseClass = "h-9 rounded-pill border border-navy px-4 text-sm";
const pillIdleClass = "text-navy hover:bg-navy hover:text-white";
const pillSelectedClass = "bg-navy text-white";

export default function PreviewClient() {
  const [items, setItems] = useState<NotificationItem[]>(() => previewItems(new Date()));
  const [status, setStatus] = useState<PreviewStatus>("ready");
  const [markingAll, setMarkingAll] = useState(false);
  const [now, setNow] = useState(() => new Date());

  const unread = items.filter((item) => !item.read).length;

  const handleRead = (item: NotificationItem) => {
    setItems((prev) =>
      prev.map((current) =>
        current.id === item.id ? { ...current, read: true } : current,
      ),
    );
  };

  const handleMarkAllRead = () => {
    setMarkingAll(true);
    setItems((prev) => prev.map((item) => ({ ...item, read: true })));
    setMarkingAll(false);
  };

  const handleReset = () => {
    const nextNow = new Date();
    setItems(previewItems(nextNow));
    setNow(nextNow);
  };

  return (
    <main className="min-h-screen bg-page px-6 py-8">
      <div className="mx-auto max-w-5xl">
        <h1 className="font-head text-2xl font-semibold text-navy">Notification preview</h1>
        <p className="mt-1 text-sm text-muted">
          ข้อมูลจำลองสำหรับการพัฒนาเท่านั้น ไม่เชื่อมต่อ WordPress หรือ Go backend
        </p>

        <div className="mt-6 flex flex-col gap-6 lg:flex-row lg:items-start">
          <section className="w-full max-w-xs shrink-0 rounded-media border border-border bg-white p-4">
            <p className="text-sm font-semibold text-ink">สถานะ</p>
            <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="สถานะการแจ้งเตือน">
              {statusOptions.map((option) => {
                const selected = status === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setStatus(option.value)}
                    className={`${pillBaseClass} ${
                      selected ? pillSelectedClass : pillIdleClass
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>

            <div className="mt-6 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setItems([])}
                className={`${pillBaseClass} ${pillIdleClass}`}
              >
                ล้างทั้งหมด
              </button>
              <button
                type="button"
                onClick={handleReset}
                className={`${pillBaseClass} ${pillIdleClass}`}
              >
                รีเซ็ตข้อมูลตัวอย่าง
              </button>
            </div>
          </section>

          <div className="relative flex h-[720px] w-full max-w-[480px] flex-col overflow-hidden border border-border bg-white">
            <NotificationPanel
              items={items}
              unread={unread}
              now={now}
              status={status}
              markingAll={markingAll}
              onRead={handleRead}
              onMarkAllRead={handleMarkAllRead}
              onRetry={() => setStatus("ready")}
              onNavigate={() => {}}
              onClose={() => {}}
            />
          </div>
        </div>
      </div>
    </main>
  );
}
