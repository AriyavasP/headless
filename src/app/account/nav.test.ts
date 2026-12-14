import { describe, it, expect } from "vitest";
import { activeTabIndex } from "./nav";

describe("activeTabIndex", () => {
  it("returns 0 for the account root", () => {
    expect(activeTabIndex("/account/")).toBe(0);
  });

  it("returns the orders tab for orders", () => {
    expect(activeTabIndex("/account/orders/")).toBe(1);
  });

  it("returns the wishlist tab for wishlist", () => {
    expect(activeTabIndex("/account/wishlist/")).toBe(2);
  });

  it("returns the coupons tab for coupons", () => {
    expect(activeTabIndex("/account/coupons/")).toBe(3);
  });

  it("returns 0 for details", () => {
    expect(activeTabIndex("/account/details/")).toBe(0);
  });

  it("returns 0 for addresses", () => {
    expect(activeTabIndex("/account/addresses")).toBe(0);
  });
});
