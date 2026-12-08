import { describe, expect, it } from "vitest";
import { activeCoupons, coupons } from "./home";

describe("activeCoupons", () => {
  it("keeps coupons through the last day in Bangkok time", () => {
    expect(activeCoupons(coupons, new Date("2026-12-31T16:59:59Z"))).toHaveLength(coupons.length);
  });
  it("hides coupons once the last day has passed", () => {
    expect(activeCoupons(coupons, new Date("2026-12-31T17:00:00Z"))).toEqual([]);
  });
});
