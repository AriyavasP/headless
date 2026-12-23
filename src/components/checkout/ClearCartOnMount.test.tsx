import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ClearCartOnMount from "@/components/checkout/ClearCartOnMount";

const clearCartAfterOrderMock = vi.hoisted(() => vi.fn());
const setCartCountMock = vi.hoisted(() => vi.fn());
const setDrawerCartMock = vi.hoisted(() => vi.fn());

vi.mock("@/app/checkout/actions", () => ({
  clearCartAfterOrder: clearCartAfterOrderMock,
}));

vi.mock("@/components/cart/cartCountStore", () => ({
  setCartCount: setCartCountMock,
}));

vi.mock("@/components/cart/cartDrawerStore", () => ({
  setDrawerCart: setDrawerCartMock,
}));

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return {
    ...actual,
    useEffect: (effect: () => void | (() => void)) => {
      effect();
    },
    useRef: (initial: unknown) => ({ current: initial }),
  };
});

async function flushAsyncWork() {
  for (let i = 0; i < 8; i += 1) {
    await Promise.resolve();
  }
}

function stubStorage(
  options: {
    getItem?: () => string | null;
    setItem?: () => void;
  } = {},
) {
  const getItem = vi.fn(options.getItem ?? (() => null));
  const setItem = vi.fn(options.setItem ?? (() => undefined));
  vi.stubGlobal("window", { localStorage: { getItem, setItem } });
  return { getItem, setItem };
}

describe("ClearCartOnMount", () => {
  beforeEach(() => {
    clearCartAfterOrderMock.mockReset();
    clearCartAfterOrderMock.mockResolvedValue(undefined);
    setCartCountMock.mockReset();
    setDrawerCartMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("clears the cart after mount when no order id is provided", async () => {
    const storage = stubStorage();

    ClearCartOnMount({});
    await flushAsyncWork();

    expect(clearCartAfterOrderMock).toHaveBeenCalledTimes(1);
    expect(setDrawerCartMock).toHaveBeenCalledWith(null);
    expect(setCartCountMock).toHaveBeenCalledWith(0);
    expect(clearCartAfterOrderMock.mock.invocationCallOrder[0]).toBeLessThan(
      setDrawerCartMock.mock.invocationCallOrder[0],
    );
    expect(storage.getItem).not.toHaveBeenCalled();
  });

  it("does nothing when the order was already cleared", async () => {
    const storage = stubStorage({ getItem: () => "1" });

    ClearCartOnMount({ orderId: 42 });
    await flushAsyncWork();

    expect(storage.getItem).toHaveBeenCalledWith("rea-cart-cleared-42");
    expect(clearCartAfterOrderMock).not.toHaveBeenCalled();
    expect(setDrawerCartMock).not.toHaveBeenCalled();
    expect(setCartCountMock).not.toHaveBeenCalled();
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it("clears and records the order id when the key is missing", async () => {
    const storage = stubStorage({ getItem: () => null });

    ClearCartOnMount({ orderId: "order-7" });
    await flushAsyncWork();

    expect(storage.getItem).toHaveBeenCalledWith("rea-cart-cleared-order-7");
    expect(clearCartAfterOrderMock).toHaveBeenCalledTimes(1);
    expect(setDrawerCartMock).toHaveBeenCalledWith(null);
    expect(setCartCountMock).toHaveBeenCalledWith(0);
    expect(storage.setItem).toHaveBeenCalledWith("rea-cart-cleared-order-7", "1");
    expect(clearCartAfterOrderMock.mock.invocationCallOrder[0]).toBeLessThan(
      storage.setItem.mock.invocationCallOrder[0],
    );
  });

  it("still clears and does not throw when localStorage read fails", async () => {
    stubStorage({
      getItem: () => {
        throw new Error("storage blocked");
      },
    });

    expect(() => ClearCartOnMount({ orderId: 9 })).not.toThrow();
    await flushAsyncWork();

    expect(clearCartAfterOrderMock).toHaveBeenCalledTimes(1);
    expect(setDrawerCartMock).toHaveBeenCalledWith(null);
    expect(setCartCountMock).toHaveBeenCalledWith(0);
  });

  it("ignores localStorage write failures after clearing", async () => {
    const storage = stubStorage({
      getItem: () => null,
      setItem: () => {
        throw new Error("storage blocked");
      },
    });

    expect(() => ClearCartOnMount({ orderId: 11 })).not.toThrow();
    await flushAsyncWork();

    expect(clearCartAfterOrderMock).toHaveBeenCalledTimes(1);
    expect(setDrawerCartMock).toHaveBeenCalledWith(null);
    expect(setCartCountMock).toHaveBeenCalledWith(0);
    expect(storage.setItem).toHaveBeenCalledWith("rea-cart-cleared-11", "1");
  });
});
