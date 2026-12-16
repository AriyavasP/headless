import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { connectPaymentSocket } from "./payment-socket";

class FakeWebSocket {
  static instances: FakeWebSocket[] = [];
  url: string;
  onopen: (() => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  sentMessages: string[] = [];

  constructor(url: string) {
    this.url = url;
    FakeWebSocket.instances.push(this);
  }

  send(data: string) {
    this.sentMessages.push(data);
  }

  close() {
    // Simulate close event later if needed.
  }

  triggerOpen() {
    this.onopen?.();
  }

  triggerMessage(data: unknown) {
    this.onmessage?.({ data: JSON.stringify(data) } as MessageEvent);
  }

  triggerClose() {
    this.onclose?.();
  }

  triggerError() {
    this.onerror?.();
  }
}

function createSocketResult(ok: boolean, url = "ws://example.com", ticket = "ticket-1") {
  return ok ? { ok: true as const, url, ticket } : { ok: false as const };
}

describe("connectPaymentSocket", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    FakeWebSocket.instances = [];
    vi.stubGlobal("WebSocket", FakeWebSocket);
    vi.stubGlobal("window", {
      location: {
        protocol: "http:",
        host: "example.com",
      },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("sends auth message as first frame on open", async () => {
    const getSocket = vi.fn().mockResolvedValue(createSocketResult(true));
    const onReady = vi.fn();
    const onEvent = vi.fn();
    const onDown = vi.fn();

    connectPaymentSocket({ getSocket, onReady, onEvent, onDown });

    await vi.runAllTimersAsync();
    expect(getSocket).toHaveBeenCalledTimes(1);

    const ws = FakeWebSocket.instances[0];
    ws.triggerOpen();
    expect(ws.sentMessages.length).toBe(1);
    expect(JSON.parse(ws.sentMessages[0])).toEqual({
      type: "auth",
      data: { ticket: "ticket-1" },
    });
  });

  it("calls onReady when ready message received", async () => {
    const getSocket = vi.fn().mockResolvedValue(createSocketResult(true));
    const onReady = vi.fn();
    const onEvent = vi.fn();
    const onDown = vi.fn();

    connectPaymentSocket({ getSocket, onReady, onEvent, onDown });
    await vi.runAllTimersAsync();

    const ws = FakeWebSocket.instances[0];
    ws.triggerOpen();
    ws.triggerMessage({ type: "ready" });

    expect(onReady).toHaveBeenCalledTimes(1);
    expect(onEvent).not.toHaveBeenCalled();
    expect(onDown).not.toHaveBeenCalled();
  });

  it("calls onEvent when payment.status message received", async () => {
    const getSocket = vi.fn().mockResolvedValue(createSocketResult(true));
    const onReady = vi.fn();
    const onEvent = vi.fn();
    const onDown = vi.fn();

    connectPaymentSocket({ getSocket, onReady, onEvent, onDown });
    await vi.runAllTimersAsync();

    const ws = FakeWebSocket.instances[0];
    ws.triggerOpen();
    ws.triggerMessage({ type: "payment.status", data: { status: "paid" } });

    expect(onEvent).toHaveBeenCalledTimes(1);
    expect(onReady).not.toHaveBeenCalled();
    expect(onDown).not.toHaveBeenCalled();
  });

  it("calls onDown on close and retries with new ticket after 2s", async () => {
    const getSocket = vi
      .fn()
      .mockResolvedValueOnce(createSocketResult(true, "ws://example.com", "ticket-1"))
      .mockResolvedValueOnce(createSocketResult(true, "ws://example.com", "ticket-2"));
    const onReady = vi.fn();
    const onEvent = vi.fn();
    const onDown = vi.fn();

    connectPaymentSocket({ getSocket, onReady, onEvent, onDown });
    await vi.runAllTimersAsync();

    const ws1 = FakeWebSocket.instances[0];
    ws1.triggerOpen();
    ws1.triggerClose();

    expect(onDown).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(2000);
    expect(getSocket).toHaveBeenCalledTimes(2);

    const ws2 = FakeWebSocket.instances[1];
    expect(ws2.url).toBe("ws://example.com");
    ws2.triggerOpen();
    expect(ws2.sentMessages[0]).toContain("ticket-2");
  });

  it("gives up after three retries", async () => {
    const getSocket = vi.fn().mockResolvedValue(createSocketResult(true));
    const onReady = vi.fn();
    const onEvent = vi.fn();
    const onDown = vi.fn();

    connectPaymentSocket({ getSocket, onReady, onEvent, onDown });
    await vi.runAllTimersAsync();

    // Initial attempt
    const ws0 = FakeWebSocket.instances[0];
    ws0.triggerOpen();
    ws0.triggerClose();
    expect(onDown).toHaveBeenCalledTimes(1);

    // Retry 1 after 2s
    await vi.advanceTimersByTimeAsync(2000);
    expect(getSocket).toHaveBeenCalledTimes(2);
    const ws1 = FakeWebSocket.instances[1];
    ws1.triggerOpen();
    ws1.triggerClose();
    expect(onDown).toHaveBeenCalledTimes(2);

    // Retry 2 after 5s
    await vi.advanceTimersByTimeAsync(5000);
    expect(getSocket).toHaveBeenCalledTimes(3);
    const ws2 = FakeWebSocket.instances[2];
    ws2.triggerOpen();
    ws2.triggerClose();
    expect(onDown).toHaveBeenCalledTimes(3);

    // Retry 3 after 15s
    await vi.advanceTimersByTimeAsync(15000);
    expect(getSocket).toHaveBeenCalledTimes(4);
    const ws3 = FakeWebSocket.instances[3];
    ws3.triggerOpen();
    ws3.triggerClose();
    expect(onDown).toHaveBeenCalledTimes(4);

    // No more retries
    await vi.advanceTimersByTimeAsync(10000);
    expect(getSocket).toHaveBeenCalledTimes(4);
    expect(FakeWebSocket.instances.length).toBe(4);
  });

  it("stop prevents callbacks and reconnects, even if getSocket resolves after stop", async () => {
    const getSocket = vi.fn().mockImplementation(() => new Promise((resolve) => {
      setTimeout(() => resolve(createSocketResult(true)), 1000);
    }));
    const onReady = vi.fn();
    const onEvent = vi.fn();
    const onDown = vi.fn();

    const stop = connectPaymentSocket({ getSocket, onReady, onEvent, onDown });

    // Stop before getSocket resolves
    stop();
    await vi.runAllTimersAsync();

    expect(getSocket).toHaveBeenCalledTimes(1);
    expect(FakeWebSocket.instances.length).toBe(0);
    expect(onReady).not.toHaveBeenCalled();
    expect(onEvent).not.toHaveBeenCalled();
    expect(onDown).not.toHaveBeenCalled();

    // Even if a socket had been created earlier, stop would close it and prevent callbacks
    const getSocket2 = vi.fn().mockResolvedValue(createSocketResult(true));
    const stop2 = connectPaymentSocket({ getSocket: getSocket2, onReady, onEvent, onDown });
    await vi.runAllTimersAsync();
    const ws = FakeWebSocket.instances[0];
    ws.triggerOpen();
    stop2();
    ws.triggerClose();
    ws.triggerMessage({ type: "ready" });
    expect(onReady).not.toHaveBeenCalled();
    expect(onDown).not.toHaveBeenCalled();
  });

  it("resolves relative url to wss on https page", async () => {
    vi.stubGlobal("window", {
      location: {
        protocol: "https:",
        host: "example.com",
      },
    });

    const getSocket = vi.fn().mockResolvedValue(createSocketResult(true, "/ws/payment"));
    const onReady = vi.fn();
    const onEvent = vi.fn();
    const onDown = vi.fn();

    connectPaymentSocket({ getSocket, onReady, onEvent, onDown });
    await vi.runAllTimersAsync();

    const ws = FakeWebSocket.instances[0];
    expect(ws.url).toBe("wss://example.com/ws/payment");
  });
});
