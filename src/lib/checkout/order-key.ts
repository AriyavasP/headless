export const ORDER_KEY_PATTERN = /^wc_order_[A-Za-z0-9]{6,40}$/;

export function isOrderKey(value: unknown): value is string {
  return typeof value === "string" && ORDER_KEY_PATTERN.test(value);
}
