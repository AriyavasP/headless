import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PaymentStatusPoller } from "@/components/checkout/PaymentStatusPoller";
import { buildSuccessPath } from "@/lib/checkout/success-outcome";

const CHECKING_MESSAGE = "กำลังตรวจสอบการชำระเงิน...";
const TIMEOUT_MESSAGE =
  "ยังไม่ได้รับการยืนยันการชำระเงิน หากคุณชำระแล้วโปรดรอสักครู่หรือติดต่อร้านพร้อมหมายเลขคำสั่งซื้อ";

const mocks = vi.hoisted(() => ({
  confirmPayment: vi.fn(),
  getPaymentSocket: vi.fn(),
  connectPaymentSocket: vi.fn(),
  stopSocket: vi.fn(),
  router: {
    replace: vi.fn(),
    refresh: vi.fn(),
    push: vi.fn(),
  },
  hook: {
    effectsEnabled: true,
    states: [] as unknown[],
    stateIndex: 0,
    cleanups: [] as Array<void | (() => void)>,
  },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => mocks.router,
}));

vi.mock("@/app/checkout/actions", () => ({
  confirmPayment: mocks.confirmPayment,
  getPaymentSocket: mocks.getPaymentSocket,
}));

vi.mock("@/lib/checkout/payment-socket", () => ({
  connectPaymentSocket: mocks.connectPaymentSocket,
}));

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return {
    ...actual,
    useEffect: (effect: () => void | (() => void)) => {
      if (!mocks.hook.effectsEnabled) return;
      const cleanup = effect();
      mocks.hook.cleanups.push(cleanup);
    },
    useState: (initial: unknown) => {
      const index = mocks.hook.stateIndex;
      mocks.hook.stateIndex += 1;
      if (index >= mocks.hook.states.length) {
        mocks.hook.states[index] = initial;
      }
      const setState = (next: unknown) => {
        const current = mocks.hook.states[index];
        mocks.hook.states[index] =
          typeof next === "function"
            ? (next as (value: unknown) => unknown)(current)
            : next;
      };
      return [mocks.hook.states[index], setState];
    },
  };
});

function resetHooks() {
  mocks.hook.effectsEnabled = true;
  mocks.hook.states.length = 0;
  mocks.hook.stateIndex = 0;
  mocks.hook.cleanups.length = 0;
}

function renderElement(props: Parameters<typeof PaymentStatusPoller>[0]) {
  mocks.hook.stateIndex = 0;
  return PaymentStatusPoller(props);
}

async function flushMicrotasks() {
  for (let i = 0; i < 8; i += 1) {
    await Promise.resolve();
  }
}

describe("PaymentStatusPoller", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetHooks();

    mocks.confirmPayment.mockReset();
    mocks.getPaymentSocket.mockReset();
    mocks.connectPaymentSocket.mockReset();
    mocks.stopSocket.mockReset();
    mocks.connectPaymentSocket.mockReturnValue(mocks.stopSocket);
    mocks.router.replace.mockReset();
    mocks.router.refresh.mockReset();
    mocks.router.push.mockReset();

    vi.stubGlobal("document", {
      hidden: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
  });

  afterEach(() => {
    for (const cleanup of mocks.hook.cleanups) {
      if (typeof cleanup === "function") cleanup();
    }
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("shows the checking message initially", () => {
    mocks.hook.effectsEnabled = false;
    const element = renderElement({ order: 10, orderKey: "key-10" });
    const html = renderToStaticMarkup(element);

    expect(html).toContain(CHECKING_MESSAGE);
    expect(html).not.toContain(TIMEOUT_MESSAGE);
  });

  it("checks after 2 seconds and redirects when paid", async () => {
    mocks.confirmPayment.mockResolvedValue({ ok: true, status: "paid" });
    const order = 77;
    const orderKey = "order-key-77";

    renderElement({ order, orderKey });

    expect(mocks.confirmPayment).not.toHaveBeenCalled();

    vi.advanceTimersByTime(2_000);

    expect(mocks.confirmPayment).toHaveBeenCalledWith(order, orderKey);

    await flushMicrotasks();

    expect(mocks.router.replace).toHaveBeenCalledWith(
      buildSuccessPath(order, orderKey),
    );
    expect(mocks.router.refresh).not.toHaveBeenCalled();
    expect(mocks.router.push).not.toHaveBeenCalled();
  });

  it("shows the timeout message after the poll timeout", async () => {
    mocks.confirmPayment.mockResolvedValue({ ok: true, status: "pending" });
    const order = 88;
    const orderKey = "order-key-88";

    renderElement({ order, orderKey });

    vi.advanceTimersByTime(5 * 60_000);
    await flushMicrotasks();

    mocks.hook.effectsEnabled = false;
    const html = renderToStaticMarkup(renderElement({ order, orderKey }));

    expect(html).toContain(TIMEOUT_MESSAGE);
    expect(html).not.toContain(CHECKING_MESSAGE);
  });
});
