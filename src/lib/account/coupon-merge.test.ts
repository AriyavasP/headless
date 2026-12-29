import { describe, expect, it } from "vitest";
import type { OfferedCoupon } from "@/lib/woocommerce/types";
import { mergeCoupons } from "./coupon-merge";

describe("mergeCoupons", () => {
  it("puts personal coupons first and dedupes codes case-insensitively", () => {
    const now = new Date("2026-01-01T00:00:00Z");
    const personal: OfferedCoupon[] = [
      {
        id: 1,
        code: "SAVE10",
        name: "Personal",
        discountType: "fixed_cart",
        amount: 50,
        minSpend: 1000,
        expiresAt: null,
      },
      {
        id: 2,
        code: "EXPIRED",
        name: "Expired",
        discountType: "fixed_cart",
        amount: 10,
        minSpend: 100,
        expiresAt: "2025-12-31T00:00:00Z",
      },
    ];
    const collected: OfferedCoupon[] = [
      {
        id: 3,
        code: "save10",
        name: "Collected duplicate",
        discountType: "fixed_cart",
        amount: 20,
        minSpend: 200,
        expiresAt: null,
      },
      {
        id: 4,
        code: "OTHER",
        name: "Other",
        discountType: "fixed_cart",
        amount: 30,
        minSpend: 300,
        expiresAt: "2027-01-01T00:00:00Z",
      },
    ];

    const result = mergeCoupons(personal, collected, now);

    expect(result.map((item) => item.code)).toEqual(["SAVE10", "OTHER"]);
    expect(result[0]).toEqual({
      id: "1",
      code: "SAVE10",
      value: "฿50",
      minSpend: "ขั้นต่ำ ฿1,000",
      title: "Personal",
      expiry: "",
    });
    expect(result[1]).toEqual({
      id: "4",
      code: "OTHER",
      value: "฿30",
      minSpend: "ขั้นต่ำ ฿300",
      title: "Other",
      expiry: "ใช้ได้ถึง 1 ม.ค. 27",
    });
  });
});
