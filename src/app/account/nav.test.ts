import { describe, it, expect } from "vitest";
import { accountSidebar } from "./nav";

describe("accountSidebar", () => {
  it("lists account sections in order", () => {
    expect(accountSidebar.map((item) => item.href)).toEqual([
      "/account/",
      "/account/orders/",
      "/account/wishlist/",
      "/account/coupons/",
      "/account/addresses/",
      "/account/details/",
    ]);
  });
});
