export const ORDER_ACCESS_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/checkout",
  maxAge: 86400,
};

export function orderAccessCookieName(order: number): string {
  return `rea_ok_${order}`;
}

export function parseOrderParam(value: unknown): number | null {
  if (typeof value !== "string" || !/^\d{1,12}$/.test(value)) {
    return null;
  }

  const order = Number(value);
  if (!Number.isSafeInteger(order) || order <= 0) {
    return null;
  }

  return order;
}
