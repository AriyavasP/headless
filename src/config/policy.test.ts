import { describe, expect, it } from "vitest";
import { shopPolicy } from "./policy";

describe("shopPolicy", () => {
  it("states the free-shipping and cash-on-delivery wording", () => {
    expect(shopPolicy.freeShippingThailand).toBe("ส่งฟรีทุกคำสั่งซื้อภายในประเทศไทย");
    expect(shopPolicy.cashOnDelivery).toBe("รองรับการชำระเงินปลายทาง");
  });
});
