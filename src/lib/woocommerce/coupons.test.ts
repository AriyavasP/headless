import { describe, expect, it } from "vitest";
import { mapOfferedCoupon, stillValid, toCouponCard } from "./coupons";
import { MappingError, type OfferedCoupon } from "./types";

const base: OfferedCoupon = { id: 1, code: "OLD300", name: "คูปองลูกค้าเก่า", discountType: "fixed_cart", amount: 300, minSpend: 2500, expiresAt: "2026-12-31T16:59:59Z" };

describe("coupons", () => {
  it("rejects a malformed item", () => {
    expect(() => mapOfferedCoupon({ id: 1 })).toThrow(MappingError);
    expect(() => mapOfferedCoupon({ ...base, name: "" })).toThrow(MappingError);
    expect(() => mapOfferedCoupon({ ...base, expiresAt: "not a date" })).toThrow(MappingError);
    expect(mapOfferedCoupon({ ...base, expiresAt: null }).expiresAt).toBeNull();
  });

  it("drops expired coupons and keeps ones without an expiry", () => {
    const list = [base, { ...base, id: 2, expiresAt: null }];
    expect(stillValid(list, new Date("2026-12-31T16:59:59Z"))).toHaveLength(1); // expiry instant itself is over
    expect(stillValid(list, new Date("2026-12-31T16:59:58Z"))).toHaveLength(2);
    expect(stillValid(list, new Date("2027-01-01T00:00:00Z"))).toEqual([list[1]]);
  });

  it("formats the card like the live shop", () => {
    expect(toCouponCard(base, "ใช้กับสินค้าทั้งหมด")).toEqual({
      title: "คูปองลูกค้าเก่า",
      subtitle: "ใช้กับสินค้าทั้งหมด",
      value: "฿300",
      minSpend: "ขั้นต่ำ ฿2,500",
      expiry: "ใช้ได้ถึง 31 ธ.ค. 26",
    });
    expect(toCouponCard({ ...base, discountType: "percent", amount: 10, expiresAt: null }, "x")).toMatchObject({ value: "10%", expiry: "" });
  });
});
