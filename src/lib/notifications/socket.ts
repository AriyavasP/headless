import type { NotificationItem } from "@/lib/notifications/backend";

type NotificationSocketResult =
  | { ok: true; url: string; ticket: string }
  | { ok: false };

type NotificationSocketOptions = {
  getSocket: () => Promise<NotificationSocketResult>;
  onReady: () => void;
  onNotification: (item: NotificationItem) => void;
  WebSocketImpl?: typeof WebSocket;
};

const RETRY_DELAYS_MS = [2_000, 5_000, 15_000];
const INFINITE_RETRY_DELAY_MS = 60_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNotificationItem(data: unknown): data is NotificationItem {
  if (!isRecord(data)) return false;
  return (
    typeof data.id === "number" &&
    Number.isInteger(data.id) &&
    data.id > 0 &&
    typeof data.orderId === "number" &&
    Number.isInteger(data.orderId) &&
    data.orderId > 0 &&
    typeof data.orderNumber === "string" &&
    data.orderNumber.length > 0 &&
    typeof data.type === "string" &&
    ["payment_success", "order_received", "processing", "shipped", "cancelled", "refunded"].includes(data.type) &&
    typeof data.totalMinor === "number" &&
    Number.isInteger(data.totalMinor) &&
    data.totalMinor >= 0 &&
    typeof data.createdAt === "string" &&
    data.createdAt.length > 0 &&
    typeof data.read === "boolean" &&
    (data.trackingProvider === undefined || typeof data.trackingProvider === "string") &&
    (data.trackingNumber === undefined || typeof data.trackingNumber === "string")
  );
}

export function connectNotificationSocket(opts: NotificationSocketOptions): () => void {
  let stopped = false;
  let socket: WebSocket | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
  let attempt = 0;

  const WS = opts.WebSocketImpl ?? WebSocket;

  function clearReconnectTimer() {
    if (reconnectTimer !== undefined) {
      clearTimeout(reconnectTimer);
      reconnectTimer = undefined;
    }
  }

  function closeSocket() {
    if (socket) {
      socket.onopen = null;
      socket.onmessage = null;
      socket.onclose = null;
      socket.onerror = null;
      try {
        socket.close();
      } catch {
        // Ignore close errors.
      }
      socket = null;
    }
  }

  function scheduleReconnect() {
    if (stopped) return;
    const delay = attempt < RETRY_DELAYS_MS.length ? RETRY_DELAYS_MS[attempt] : INFINITE_RETRY_DELAY_MS;
    attempt++;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = undefined;
      if (!stopped) {
        void connect();
      }
    }, delay);
  }

  function handleOpen(ws: WebSocket, ticket: string) {
    ws.send(JSON.stringify({ type: "auth", data: { ticket } }));
  }

  function handleMessage(event: MessageEvent) {
    if (stopped) return;
    try {
      const raw: unknown = JSON.parse(String(event.data));
      if (!isRecord(raw) || typeof raw.type !== "string") return;

      if (raw.type === "ready") {
        attempt = 0;
        opts.onReady();
      } else if (raw.type === "notification") {
        const data = raw.data;
        if (isNotificationItem(data)) {
          opts.onNotification(data);
        }
      }
    } catch {
      // Ignore malformed messages.
    }
  }

  async function connect() {
    if (stopped) return;

    let result: NotificationSocketResult;
    try {
      result = await opts.getSocket();
    } catch {
      scheduleReconnect();
      return;
    }

    if (stopped) return;

    if (!result.ok) {
      scheduleReconnect();
      return;
    }

    let resolvedUrl = result.url;
    if (resolvedUrl.startsWith("/")) {
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      resolvedUrl = `${protocol}//${window.location.host}${resolvedUrl}`;
    }

    try {
      socket = new WS(resolvedUrl);
    } catch {
      scheduleReconnect();
      return;
    }

    socket.onopen = () => {
      if (stopped) return;
      handleOpen(socket as WebSocket, result.ticket);
    };
    socket.onmessage = handleMessage;
    socket.onclose = () => {
      if (stopped) return;
      closeSocket();
      scheduleReconnect();
    };
    socket.onerror = () => {
      if (stopped) return;
      closeSocket();
      scheduleReconnect();
    };
  }

  void connect();

  return function stop() {
    if (stopped) return;
    stopped = true;
    clearReconnectTimer();
    closeSocket();
  };
}
