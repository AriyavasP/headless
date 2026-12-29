import { cartStrings, strings } from "@/config/strings";

const MESSAGES: Record<string, string> = {
  woocommerce_rest_cart_invalid_key: cartStrings.cartChanged,
  woocommerce_rest_cart_coupon_error: cartStrings.couponInvalid,
  woocommerce_rest_product_out_of_stock: strings.outOfStock,
  woocommerce_rest_product_partially_out_of_stock: cartStrings.notEnoughStock,
  woocommerce_rest_product_too_many_in_cart: cartStrings.notEnoughStock,
  invalid_token: cartStrings.cartExpired,
  rate_limited: cartStrings.rateLimited,
  rea_redeem_limit: cartStrings.redeemLimit,
  rea_redeem_not_eligible: cartStrings.redeemNotEligible,
};

export const cartErrorMessage = (code: string): string => MESSAGES[code] ?? cartStrings.genericError;
