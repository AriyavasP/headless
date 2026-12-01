import { describe, expect, it } from "vitest";
import { formatMoney } from "./money";

const thb = (amount: number) => ({ amount, currency: "THB", minorUnit: 2 });

describe("formatMoney", () => {
  it.each([
    [179000, "฿1,790.00"],
    [0, "฿0.00"],
    [5, "฿0.05"],
    [100, "฿1.00"],
    [123456789, "฿1,234,567.89"],
  ])("formats %i as %s", (amount, expected) => {
    expect(formatMoney(thb(amount))).toBe(expected);
  });

  it.each([1790.5, -1, NaN, Number.MAX_SAFE_INTEGER + 1])("throws RangeError for amount %s", (amount) => {
    expect(() => formatMoney(thb(amount))).toThrow(RangeError);
  });

  it("throws RangeError for a currency other than THB", () => {
    expect(() => formatMoney({ amount: 100, currency: "USD", minorUnit: 2 })).toThrow(RangeError);
  });

  it("throws RangeError for minorUnit 0", () => {
    expect(() => formatMoney({ amount: 100, currency: "THB", minorUnit: 0 })).toThrow(RangeError);
  });
});
