import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { notificationTitle, notificationDetail, relativeTime, toastMessage } from "./format";
import type { NotificationItem } from "./backend";
import { connectNotificationSocket } from "./socket";

describe("format", () => {
  const baseItem: NotificationItem = {
    id: 1,
    orderId: 10,
    orderNumber: "12345",
    type: "payment_success",
    totalMinor: 129000,
    createdAt: "2025-03-01T00:00:00.000Z",
    read: false,
  };

  it("notificationTitle returns Thai strings", () => {
    expect(notificationTitle("payment_success")).toBe("ชำระเงินสำเร็จ");
    expect(notificationTitle("order_received")).toBe("ได้รับคำสั่งซื้อแล้ว");
    expect(notificationTitle("shipped")).toBe("จัดส่งแล้ว");
    expect(notificationTitle("cancelled")).toBe("ยกเลิกคำสั่งซื้อ");
    expect(notificationTitle("refunded")).toBe("คืนเงินแล้ว");
    expect(notificationTitle("processing")).toBe("กำลังดำเนินการ");
  });

  it("notificationDetail includes order number", () => {
    const item = { ...baseItem };
    expect(notificationDetail(item)).toBe("คำสั่งซื้อ #12345 · ฿1,290");
  });

  it("notificationDetail adds tracking for shipped", () => {
    const item: NotificationItem = {
      ...baseItem,
      type: "shipped",
      trackingProvider: "ThaiPost",
      trackingNumber: "ABC123",
    };
    expect(notificationDetail(item)).toBe("คำสั่งซื้อ #12345 · ThaiPost ABC123");
  });

  it("notificationDetail omits tracking if missing for shipped", () => {
    const item: NotificationItem = { ...baseItem, type: "shipped" };
    expect(notificationDetail(item)).toBe("คำสั่งซื้อ #12345");
  });

  it("formats money with decimals when needed", () => {
    const item: NotificationItem = { ...baseItem, totalMinor: 12345 };
    expect(notificationDetail(item)).toBe("คำสั่งซื้อ #12345 · ฿123.45");
  });

  it("notificationDetail for processing omits amount", () => {
    const item: NotificationItem = { ...baseItem, type: "processing" };
    expect(notificationDetail(item)).toBe("คำสั่งซื้อ #12345");
  });

  it("relativeTime works", () => {
    const now = new Date("2025-03-01T00:00:30.000Z");
    expect(relativeTime("2025-03-01T00:00:00.000Z", now)).toBe("เมื่อสักครู่");
    expect(relativeTime("2025-02-28T23:59:00.000Z", now)).toBe("1 นาทีที่แล้ว");
    expect(relativeTime("2025-02-28T23:00:00.000Z", now)).toBe("1 ชั่วโมงที่แล้ว");
    expect(relativeTime("2025-02-28T00:00:00.000Z", now)).toBe("เมื่อวาน");
    expect(relativeTime("2025-02-25T00:00:00.000Z", now)).toBe("4 วันที่แล้ว");
  });

  it("toastMessage", () => {
    const shipped: NotificationItem = { ...baseItem, type: "shipped" };
    expect(toastMessage(shipped)).toBe("คำสั่งซื้อ #12345 กำลังเดินทางไปหาคุณ");
    const other: NotificationItem = { ...baseItem };
    expect(toastMessage(other)).toBe("คำสั่งซื้อ #12345 · ฿1,290");
  });
});

describe("socket", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function createFakeWebSocket() {
    class FakeWebSocket {
      static instances: FakeWebSocket[] = [];
      sent: string[] = [];
      onopen: ((this: WebSocket, ev: Event) => any) | null = null;
      onmessage: ((this: WebSocket, ev: MessageEvent) => any) | null = null;
      onclose: ((this: WebSocket, ev: CloseEvent) => any) | null = null;
      onerror: ((this: WebSocket, ev: Event) => any) | null = null;
      readyState = 0;
      url: string;

      constructor(url: string) {
        this.url = url;
        FakeWebSocket.instances.push(this);
      }

      send(data: string) {
        this.sent.push(data);
      }

      close() {
        this.readyState = 3;
        if (this.onclose) {
          const event = new CloseEvent("close");
          this.onclose.call(this as unknown as WebSocket, event);
        }
      }

      // helpers for tests
      open() {
        this.readyState = 1;
        if (this.onopen) {
          const event = new Event("open");
          this.onopen.call(this as unknown as WebSocket, event);
        }
      }

      receiveMessage(type: string, data?: unknown) {
        if (this.onmessage) {
          const event = new MessageEvent("message", {
            data: JSON.stringify({ type, data }),
          });
          this.onmessage.call(this as unknown as WebSocket, event);
        }
      }

      error() {
        if (this.onerror) {
          const event = new Event("error");
          this.onerror.call(this as unknown as WebSocket, event);
        }
      }
    }
    return FakeWebSocket;
  }

  function createGetSocketMock(okResult: { url: string; ticket: string }) {
    const getSocket = vi.fn().mockResolvedValue({ ok: true, ...okResult });
    return getSocket;
  }

  it("authenticates first, then receives ready and multiple notifications", async () => {
    const FakeWebSocket = createFakeWebSocket();
    const getSocket = createGetSocketMock({ url: "ws://test", ticket: "ticket-1" });
    const onReady = vi.fn();
    const onNotification = vi.fn();

    const stop = connectNotificationSocket({
      getSocket,
      onReady,
      onNotification,
      WebSocketImpl: FakeWebSocket as unknown as typeof WebSocket,
    });

    await vi.runAllTimersAsync();
    expect(FakeWebSocket.instances.length).toBe(1);
    const ws = FakeWebSocket.instances[0];
    ws.open();
    expect(ws.sent[0]).toBe(JSON.stringify({ type: "auth", data: { ticket: "ticket-1" } }));

    ws.receiveMessage("ready");
    expect(onReady).toHaveBeenCalledTimes(1);

    const item1: NotificationItem = {
      id: 1,
      orderId: 10,
      orderNumber: "111",
      type: "shipped",
      totalMinor: 100,
      createdAt: "2025-03-01T00:00:00Z",
      read: false,
    };
    const item2: NotificationItem = {
      id: 2,
      orderId: 20,
      orderNumber: "222",
      type: "payment_success",
      totalMinor: 200,
      createdAt: "2025-03-01T00:00:00Z",
      read: false,
    };
    ws.receiveMessage("notification", item1);
    ws.receiveMessage("notification", item2);
    expect(onNotification).toHaveBeenCalledTimes(2);
    expect(onNotification).toHaveBeenNthCalledWith(1, item1);
    expect(onNotification).toHaveBeenNthCalledWith(2, item2);

    stop();
  });

  it("reconnects with a new ticket after delays", async () => {
    const FakeWebSocket = createFakeWebSocket();
    const getSocket = vi.fn()
      .mockResolvedValueOnce({ ok: true, url: "ws://test", ticket: "ticket-1" })
      .mockResolvedValueOnce({ ok: true, url: "ws://test", ticket: "ticket-2" });
    const onReady = vi.fn();
    const onNotification = vi.fn();

    connectNotificationSocket({
      getSocket,
      onReady,
      onNotification,
      WebSocketImpl: FakeWebSocket as unknown as typeof WebSocket,
    });

    await vi.runAllTimersAsync();
    expect(FakeWebSocket.instances.length).toBe(1);
    const ws1 = FakeWebSocket.instances[0];
    ws1.open();
    ws1.receiveMessage("ready");
    expect(getSocket).toHaveBeenCalledTimes(1);

    // simulate close
    ws1.close();
    await vi.advanceTimersByTimeAsync(2000);
    expect(FakeWebSocket.instances.length).toBe(2);
    const ws2 = FakeWebSocket.instances[1];
    expect(getSocket).toHaveBeenCalledTimes(2);
    ws2.open();
    expect(ws2.sent[0]).toBe(JSON.stringify({ type: "auth", data: { ticket: "ticket-2" } }));

    ws2.receiveMessage("ready");
    expect(onReady).toHaveBeenCalledTimes(2);
  });

  it("malformed messages are ignored", async () => {
    const FakeWebSocket = createFakeWebSocket();
    const getSocket = createGetSocketMock({ url: "ws://test", ticket: "ticket-1" });
    const onReady = vi.fn();
    const onNotification = vi.fn();

    connectNotificationSocket({
      getSocket,
      onReady,
      onNotification,
      WebSocketImpl: FakeWebSocket as unknown as typeof WebSocket,
    });

    await vi.runAllTimersAsync();
    const ws = FakeWebSocket.instances[0];
    ws.open();
    ws.receiveMessage("ready");
    ws.receiveMessage("notification", { id: "bad" });
    ws.receiveMessage("unknown", {});
    expect(onNotification).not.toHaveBeenCalled();
    expect(onReady).toHaveBeenCalledTimes(1);
  });

  it("parses processing notification type", async () => {
    const FakeWebSocket = createFakeWebSocket();
    const getSocket = createGetSocketMock({ url: "ws://test", ticket: "ticket-1" });
    const onReady = vi.fn();
    const onNotification = vi.fn();

    connectNotificationSocket({
      getSocket,
      onReady,
      onNotification,
      WebSocketImpl: FakeWebSocket as unknown as typeof WebSocket,
    });

    await vi.runAllTimersAsync();
    const ws = FakeWebSocket.instances[0];
    ws.open();
    ws.receiveMessage("ready");

    const processingItem: NotificationItem = {
      id: 3,
      orderId: 30,
      orderNumber: "333",
      type: "processing",
      totalMinor: 0,
      createdAt: "2025-03-01T00:00:00Z",
      read: false,
    };
    ws.receiveMessage("notification", processingItem);
    expect(onNotification).toHaveBeenCalledTimes(1);
    expect(onNotification).toHaveBeenCalledWith(processingItem);
  });

  it("stop prevents further actions", async () => {
    const FakeWebSocket = createFakeWebSocket();
    const getSocket = createGetSocketMock({ url: "ws://test", ticket: "ticket-1" });
    const onReady = vi.fn();
    const onNotification = vi.fn();

    const stop = connectNotificationSocket({
      getSocket,
      onReady,
      onNotification,
      WebSocketImpl: FakeWebSocket as unknown as typeof WebSocket,
    });

    await vi.runAllTimersAsync();
    const ws = FakeWebSocket.instances[0];
    ws.open();
    ws.receiveMessage("ready");
    stop();

    ws.receiveMessage("notification", {
      id: 1,
      orderId: 10,
      orderNumber: "111",
      type: "shipped",
      totalMinor: 100,
      createdAt: "2025-03-01T00:00:00Z",
      read: false,
    });
    expect(onNotification).not.toHaveBeenCalled();

    // reconnect timer should be cleared
    await vi.runAllTimersAsync();
    expect(FakeWebSocket.instances.length).toBe(1);
  });
});
