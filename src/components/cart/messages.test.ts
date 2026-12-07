import { describe, expect, it } from "vitest";
import { cartStrings, strings } from "@/config/strings";
import { cartErrorMessage } from "./messages";

describe("cartErrorMessage", () => {
  it("tells partly out of stock apart from sold out", () => {
    expect(cartErrorMessage("woocommerce_rest_product_partially_out_of_stock")).toBe(cartStrings.notEnoughStock);
    expect(cartErrorMessage("woocommerce_rest_product_out_of_stock")).toBe(strings.outOfStock);
  });

  it("falls back to the generic message", () => {
    expect(cartErrorMessage("unavailable")).toBe(cartStrings.genericError);
  });
});
