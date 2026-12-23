// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { ORDER_KEY_PATTERN } from "./order-key";
import {
  buildSuccessPath,
  decideSuccessOutcome,
  readSuccessParams,
  type ConfirmLike,
} from "./success-outcome";

const KEY = "wc_order_ABC123";

describe("readSuccessParams", () => {
  it("reads valid params", () => {
    expect(readSuccessParams({ order: "42", key: KEY, pm: "omise" })).toEqual({
      order: 42,
      key: KEY,
      pm: "omise",
    });
  });

  it("returns null when key is missing", () => {
    expect(readSuccessParams({ order: "42" })).toBeNull();
  });

  it("returns null for a bad key pattern", () => {
    expect(ORDER_KEY_PATTERN.test("bad_key")).toBe(false);
    expect(readSuccessParams({ order: "42", key: "bad_key" })).toBeNull();
  });

  it("returns null for a non numeric order", () => {
    expect(readSuccessParams({ order: "abc", key: KEY })).toBeNull();
  });

  it("returns null for order 0", () => {
    expect(readSuccessParams({ order: "0", key: KEY })).toBeNull();
  });

  it("returns null for an order that is too long", () => {
    expect(readSuccessParams({ order: "1234567890123", key: KEY })).toBeNull();
  });

  it("returns null for array order or key values", () => {
    expect(readSuccessParams({ order: ["42", "43"], key: KEY })).toBeNull();
    expect(readSuccessParams({ order: "42", key: [KEY, KEY] })).toBeNull();
  });

  it("accepts whitelisted pm values and defaults others to omise", () => {
    expect(readSuccessParams({ order: "42", key: KEY, pm: "omise_promptpay" })?.pm).toBe(
      "omise_promptpay"
    );
    expect(readSuccessParams({ order: "42", key: KEY, pm: "omise_truemoney" })?.pm).toBe(
      "omise_truemoney"
    );
    expect(readSuccessParams({ order: "42", key: KEY, pm: "omise_rabbit_linepay" })?.pm).toBe(
      "omise_rabbit_linepay"
    );
    expect(readSuccessParams({ order: "42", key: KEY, pm: "unknown" })?.pm).toBe("omise");
    expect(readSuccessParams({ order: "42", key: KEY })?.pm).toBe("omise");
    expect(readSuccessParams({ order: "42", key: KEY, pm: ["bacs"] })?.pm).toBe("omise");
  });
});

describe("buildSuccessPath", () => {
  it("encodes the key", () => {
    expect(buildSuccessPath(42, "wc_order_AbC123/+=")).toBe(
      "/checkout/success/?order=42&key=wc_order_AbC123%2F%2B%3D&pm=omise"
    );
  });
});

describe("decideSuccessOutcome", () => {
  it("redirects to / without calling confirm when key is missing", async () => {
    const confirm = vi.fn(async (): Promise<ConfirmLike> => ({
      ok: true,
      status: "paid",
      paymentMethod: "omise",
    }));

    await expect(decideSuccessOutcome({ order: "42" }, confirm)).resolves.toEqual({
      kind: "redirect",
      to: "/",
    });
    expect(confirm).not.toHaveBeenCalled();
  });

  it("redirects to / for an invalid key", async () => {
    const confirm = vi.fn(async (): Promise<ConfirmLike> => ({
      ok: true,
      status: "paid",
      paymentMethod: "omise",
    }));

    await expect(
      decideSuccessOutcome({ order: "42", key: "invalid", pm: "omise" }, confirm)
    ).resolves.toEqual({ kind: "redirect", to: "/" });
    expect(confirm).not.toHaveBeenCalled();
  });

  it("redirects to / when confirm returns not_found", async () => {
    const confirm = vi.fn(async (): Promise<ConfirmLike> => ({
      ok: false,
      code: "not_found",
    }));

    await expect(
      decideSuccessOutcome({ order: "42", key: KEY, pm: "omise" }, confirm)
    ).resolves.toEqual({ kind: "redirect", to: "/" });
  });

  it("redirects to / when confirm is unavailable", async () => {
    const confirm = vi.fn(async (): Promise<ConfirmLike> => ({
      ok: false,
      code: "unavailable",
    }));

    await expect(
      decideSuccessOutcome({ order: "42", key: KEY, pm: "omise" }, confirm)
    ).resolves.toEqual({ kind: "redirect", to: "/" });
  });

  it("redirects to checkout payment failed when status is failed", async () => {
    const confirm = vi.fn(async (): Promise<ConfirmLike> => ({
      ok: true,
      status: "failed",
      paymentMethod: "omise",
    }));

    await expect(
      decideSuccessOutcome({ order: "42", key: KEY, pm: "omise" }, confirm)
    ).resolves.toEqual({ kind: "redirect", to: "/checkout/?payment=failed" });
  });

  it("shows paid true for paid other payments", async () => {
    const confirm = vi.fn(async (): Promise<ConfirmLike> => ({
      ok: true,
      status: "paid",
      paymentMethod: "omise",
    }));

    await expect(
      decideSuccessOutcome({ order: "42", key: KEY, pm: "omise" }, confirm)
    ).resolves.toEqual({ kind: "show", method: "other", paid: true });
  });

  it("shows paid true for paid cod", async () => {
    const confirm = vi.fn(async (): Promise<ConfirmLike> => ({
      ok: true,
      status: "paid",
      paymentMethod: "cod",
    }));

    await expect(
      decideSuccessOutcome({ order: "42", key: KEY, pm: "omise" }, confirm)
    ).resolves.toEqual({ kind: "show", method: "cod", paid: true });
  });

  it("redirects pending omise payments to the return page with pm preserved", async () => {
    const confirm = vi.fn(async (): Promise<ConfirmLike> => ({
      ok: true,
      status: "pending",
      paymentMethod: "omise_promptpay",
    }));

    await expect(
      decideSuccessOutcome(
        { order: "42", key: KEY, pm: "omise_promptpay" },
        confirm
      )
    ).resolves.toEqual({
      kind: "redirect",
      to: `/checkout/return/?order=42&key=${encodeURIComponent(KEY)}&pm=omise_promptpay`,
    });
  });

  it("shows paid false for pending cod", async () => {
    const confirm = vi.fn(async (): Promise<ConfirmLike> => ({
      ok: true,
      status: "pending",
      paymentMethod: "cod",
    }));

    await expect(
      decideSuccessOutcome({ order: "42", key: KEY, pm: "omise" }, confirm)
    ).resolves.toEqual({ kind: "show", method: "cod", paid: false });
  });

  it("shows paid false for pending bacs", async () => {
    const confirm = vi.fn(async (): Promise<ConfirmLike> => ({
      ok: true,
      status: "pending",
      paymentMethod: "bacs",
    }));

    await expect(
      decideSuccessOutcome({ order: "42", key: KEY, pm: "omise" }, confirm)
    ).resolves.toEqual({ kind: "show", method: "bacs", paid: false });
  });

  it("calls confirm with the parsed order and key", async () => {
    const confirm = vi.fn(async (): Promise<ConfirmLike> => ({
      ok: true,
      status: "paid",
      paymentMethod: "omise",
    }));

    await decideSuccessOutcome({ order: "42", key: KEY, pm: "omise" }, confirm);

    expect(confirm).toHaveBeenCalledWith(42, KEY);
  });
});
