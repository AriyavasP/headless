import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Cart } from "@/lib/woocommerce/cart-types";

// An in-memory shop cart: only the coupons matter here.
let serverCoupons: string[] = [];

function cartWith(codes: string[]): Cart {
  return {
    coupons: codes.map((code) => ({ code, discount: { amount: 100, currency: "THB" } })),
    items: [],
    itemsCount: 1,
  } as unknown as Cart;
}

type Reply = { ok: true; cart: Cart; token: string } | { ok: false; code: string };

const cartRequest = vi.fn(async (op: string, _token: string | undefined, body?: unknown): Promise<Reply> => {
  const code = (body as { code?: string } | undefined)?.code ?? "";
  if (op === "apply-coupon") serverCoupons.push(code);
  if (op === "remove-coupon") serverCoupons = serverCoupons.filter((c) => c !== code);
  return { ok: true, cart: cartWith(serverCoupons), token: "tok" };
});

vi.mock("../../lib/woocommerce/cart-backend", () => ({ cartRequest: (...args: [string, string | undefined, unknown]) => cartRequest(...args) }));
vi.mock("../../lib/woocommerce/cart-session", () => ({
  clearCartToken: vi.fn(),
  getCart: vi.fn(),
  readCartToken: vi.fn(async () => "tok"),
  writeCartCount: vi.fn(),
  writeCartToken: vi.fn(),
}));
vi.mock("../../lib/woocommerce", () => ({ getWooClient: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { applyCoupon, replaceCoupon } from "./actions";

const codes = (result: Awaited<ReturnType<typeof replaceCoupon>>) => (result.cart?.coupons ?? []).map((c) => c.code);

describe("one coupon per cart", () => {
  beforeEach(() => {
    serverCoupons = [];
    cartRequest.mockClear();
  });

  it("drops the coupon the browser does not know about (typed at checkout, then back to the cart page)", async () => {
    serverCoupons = ["CHECKOUT10"];
    // the cart page still believes the cart has no coupon, so it sends an empty list
    const result = await replaceCoupon("CART20", []);
    expect(result.ok).toBe(true);
    expect(codes(result)).toEqual(["CART20"]);
  });

  it("drops a coupon the browser sent as well", async () => {
    serverCoupons = ["A"];
    expect(codes(await replaceCoupon("B", ["A"]))).toEqual(["B"]);
  });

  it("does not remove the coupon that is being applied again", async () => {
    serverCoupons = ["A"];
    await replaceCoupon("a", []);
    expect(cartRequest.mock.calls.some(([op]) => op === "remove-coupon")).toBe(false);
  });

  it("applyCoupon (collect button, account list) also replaces the coupon already in the cart", async () => {
    serverCoupons = ["OLD"];
    const result = await applyCoupon("NEW");
    expect(result.ok).toBe(true);
    expect(codes(result)).toEqual(["NEW"]);
  });

  it("falls back to the browser's list when the cart cannot be read", async () => {
    serverCoupons = ["A"];
    cartRequest.mockImplementationOnce(async (): Promise<Reply> => ({ ok: false, code: "unavailable" }));
    expect(codes(await replaceCoupon("B", ["A"]))).toEqual(["B"]);
  });
});
