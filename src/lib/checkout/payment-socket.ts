type PaymentSocketResult =
  | { ok: true; url: string; ticket: string }
  | { ok: false };

type PaymentSocketOptions = {
  getSocket: () => Promise<PaymentSocketResult>;
  onReady: () => void;
  onEvent: () => void;
  onDown: () => void;
  WebSocketImpl?: typeof WebSocket;
};

const RETRY_DELAYS_MS = [2_000, 5_000, 15_000];

export function connectPaymentSocket(opts: PaymentSocketOptions): () => void {
  let stopped = false;
  let socket: WebSocket | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
  let attempt = 0;
  let downNotified = false;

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

  function handleDown() {
    if (stopped || downNotified) return;
    downNotified = true;
    opts.onDown();

    if (attempt < RETRY_DELAYS_MS.length) {
      const delay = RETRY_DELAYS_MS[attempt];
      attempt++;
      reconnectTimer = setTimeout(() => {
        reconnectTimer = undefined;
        if (!stopped) {
          void connect();
        }
      }, delay);
    }
  }

  function handleOpen(ws: WebSocket, ticket: string) {
    ws.send(JSON.stringify({ type: "auth", data: { ticket } }));
  }

  function handleMessage(event: MessageEvent) {
    if (stopped) return;
    try {
      const raw: unknown = JSON.parse(String(event.data));
      if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return;
      const message = raw as Record<string, unknown>;
      if (typeof message.type !== "string") return;

      if (message.type === "ready") {
        attempt = 0;
        opts.onReady();
      } else if (message.type === "payment.status") {
        const data = message.data;
        if (typeof data === "object" && data !== null && !Array.isArray(data)) {
          const status = (data as Record<string, unknown>).status;
          if (status === "paid" || status === "failed") {
            opts.onEvent();
          }
        }
      }
    } catch {
      // Ignore malformed messages.
    }
  }

  async function connect() {
    if (stopped) return;

    downNotified = false;
    let result: PaymentSocketResult;
    try {
      result = await opts.getSocket();
    } catch {
      handleDown();
      return;
    }

    if (stopped) return;

    if (!result.ok) {
      handleDown();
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
      handleDown();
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
      handleDown();
    };
    socket.onerror = () => {
      if (stopped) return;
      closeSocket();
      handleDown();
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
