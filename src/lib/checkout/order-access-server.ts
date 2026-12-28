import { cookies } from "next/headers";
import { orderAccessCookieName } from "@/lib/checkout/order-access";
import { isOrderKey } from "@/lib/checkout/order-key";

export async function readOrderKey(order: number): Promise<string | null> {
  const cookieStore = await cookies();
  const value = cookieStore.get(orderAccessCookieName(order))?.value;

  return isOrderKey(value) ? value : null;
}
