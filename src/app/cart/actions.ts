"use server";

import { revalidatePath } from "next/cache";
import { cartRequest, type CartOperation } from "../../lib/woocommerce/cart-backend";
import { clearCartToken, getCart, readCartToken, writeCartCount, writeCartToken } from "../../lib/woocommerce/cart-session";
import { getWooClient } from "../../lib/woocommerce";
import { stillValid, toCouponCard } from "../../lib/woocommerce/coupons";
import { REDEEM_CATEGORY_SLUG, REDEEM_MIN_BAHT } from "../../config/home";
import { formatMoney } from "../../lib/money";
import type { RedeemProduct } from "../../components/cart/RedeemProducts";
import type { Cart } from "../../lib/woocommerce/cart-types";

const MAX_QUANTITY = 9999;
const MAX_KEY_LENGTH = 200;
const MAX_COUPON_LENGTH = 100;

type ActionResult = { ok: true; cart: Cart } | { ok: false; code: string; cart?: Cart };

function isPositiveSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function isValidQuantity(value: unknown): value is number {
  return isPositiveSafeInteger(value) && value <= MAX_QUANTITY;
}

function isValidKey(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= MAX_KEY_LENGTH;
}

function isValidCoupon(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= MAX_COUPON_LENGTH;
}

async function persistToken(token: string | undefined): Promise<void> {
  if (token) await writeCartToken(token);
}

async function remember(cart: Cart): Promise<Cart> {
  await writeCartCount(cart.itemsCount);
  return cart;
}

async function currentCartAfterInvalidKey(code: string, token: string | undefined): Promise<ActionResult> {
  if (code !== "woocommerce_rest_cart_invalid_key") return { ok: false, code };

  const current = await cartRequest("get", token);
  if (current.ok) {
    await persistToken(current.token);
    return { ok: false, code, cart: await remember(current.cart) };
  }
  if (current.code === "invalid_token") await clearCartToken();
  return { ok: false, code };
}

async function perform(op: CartOperation, token: string | undefined, body: unknown): Promise<ActionResult> {
  const result = await cartRequest(op, token, body);
  if (result.ok) {
    await persistToken(result.token);
    revalidatePath("/cart/");
    return { ok: true, cart: await remember(result.cart) };
  }
  if (result.code === "invalid_token") {
    await clearCartToken();
    return { ok: false, code: result.code };
  }
  return currentCartAfterInvalidKey(result.code, result.token ?? token);
}

export async function addToCart(id: number, quantity: number): Promise<ActionResult> {
  if (!isPositiveSafeInteger(id) || !isValidQuantity(quantity)) {
    return { ok: false, code: "invalid_input" };
  }

  const token = await readCartToken();
  const result = await cartRequest("add-item", token, { id, quantity });
  if (result.ok) {
    await persistToken(result.token);
    revalidatePath("/cart/");
    return { ok: true, cart: await remember(result.cart) };
  }

  if (result.code === "invalid_token") {
    await clearCartToken();
    const retry = await cartRequest("add-item", undefined, { id, quantity });
    if (retry.ok) {
      await persistToken(retry.token);
      revalidatePath("/cart/");
      return { ok: true, cart: await remember(retry.cart) };
    }
    if (retry.code === "invalid_token") {
      await clearCartToken();
      return { ok: false, code: "invalid_token" };
    }
    return currentCartAfterInvalidKey(retry.code, retry.token);
  }

  return currentCartAfterInvalidKey(result.code, result.token ?? token);
}

export async function updateCartItem(key: string, quantity: number): Promise<ActionResult> {
  if (!isValidKey(key) || !isValidQuantity(quantity)) {
    return { ok: false, code: "invalid_input" };
  }
  const token = await readCartToken();
  return perform("update-item", token, { key, quantity });
}

export async function removeCartItem(key: string): Promise<ActionResult> {
  if (!isValidKey(key)) return { ok: false, code: "invalid_input" };
  const token = await readCartToken();
  return perform("remove-item", token, { key });
}

/** One coupon per cart, whichever screen the code comes from (cart, drawer, checkout, collect button, account list). */
export async function applyCoupon(code: string): Promise<ActionResult> {
  if (!isValidCoupon(code)) return { ok: false, code: "invalid_input" };
  return replaceCoupon(code, []);
}

/**
 * One coupon per cart: drop every other coupon, then apply `code`, in one round trip from the browser.
 * The coupons to drop are read from the cart on the server. `remove` is only the browser's view of the cart, which can be
 * stale (a coupon typed at checkout, then back to the cart page), so it is used only when the server cart cannot be read.
 */
export async function replaceCoupon(code: string, remove: string[]): Promise<ActionResult> {
  if (!isValidCoupon(code) || remove.length > 5 || !remove.every(isValidCoupon)) return { ok: false, code: "invalid_input" };
  let token = await readCartToken();
  const current = await cartRequest("get", token);
  if (!current.ok && current.code === "invalid_token") {
    await clearCartToken();
    return { ok: false, code: current.code };
  }
  const toDrop = current.ok ? current.cart.coupons.map((coupon) => coupon.code) : remove;
  for (const old of toDrop) {
    if (old.toLowerCase() === code.toLowerCase()) continue;
    const dropped = await cartRequest("remove-coupon", token, { code: old });
    if (dropped.ok) {
      await persistToken(dropped.token);
      token = dropped.token ?? token;
    } else if (dropped.code === "invalid_token") {
      await clearCartToken();
      return { ok: false, code: dropped.code };
    }
  }
  const result = await perform("apply-coupon", token, { code });
  if (result.ok || result.cart) return result;
  // the old coupon may already be gone: report the cart as it is now
  const after = await cartRequest("get", token);
  return after.ok ? { ok: false, code: result.code, cart: await remember(after.cart) } : result;
}

export async function removeCoupon(code: string): Promise<ActionResult> {
  if (!isValidCoupon(code)) return { ok: false, code: "invalid_input" };
  const token = await readCartToken();
  return perform("remove-coupon", token, { code });
}

export type DrawerCoupon = { id: number; code: string; discountType: string; amount: number; value: string; name: string; minSpend: string; minSpendAmount: number; expiry: string };

/** Coupons for the cart drawer: not expired, formatted like the home page. Empty when the shop cannot be reached. */
export async function loadDrawerCoupons(): Promise<DrawerCoupon[]> {
  try {
    const list = stillValid(await getWooClient().listCoupons());
    return list.map((c) => {
      const card = toCouponCard(c, "");
      return { id: c.id, code: c.code, discountType: c.discountType, amount: c.amount, value: card.value, name: card.title, minSpend: card.minSpend, minSpendAmount: c.minSpend, expiry: card.expiry };
    });
  } catch {
    return [];
  }
}

/** The current cart for the drawer. `cart: null` with `error: false` means there is no cart yet. */
export async function loadDrawerCart(): Promise<{ cart: Cart | null; error: boolean }> {
  const result = await getCart();
  if (result.status === "ok") return { cart: await remember(result.cart), error: false };
  if (result.status === "empty") await writeCartCount(0);
  return { cart: null, error: result.status === "error" };
}

/** Products of the "redeem" category, offered in the drawer once the cart reaches the threshold. Empty on any failure. */
export async function loadRedeemProducts(): Promise<RedeemProduct[]> {
  try {
    const page = await getWooClient().listProducts({ categorySlug: REDEEM_CATEGORY_SLUG, page: 1, perPage: 20 });
    return page.products.map((p) => ({
      id: p.id,
      name: p.name,
      imageSrc: p.images[0]?.src ?? "/mock/placeholder.svg",
      imageAlt: p.images[0]?.alt ?? p.name,
      price: formatMoney(p.price),
      regularPrice: p.regularPrice.amount > p.price.amount ? formatMoney(p.regularPrice) : null,
      inStock: p.inStock,
    }));
  } catch {
    return [];
  }
}

/** The baht the cart must reach (without redeem products) to buy redeem products: the shop's setting, the default when the shop has none, null when it could not be reached. */
export async function loadRedeemMinBaht(): Promise<number | null> {
  try {
    const { redeemMinAmount } = await getWooClient().getSettings();
    return redeemMinAmount ?? REDEEM_MIN_BAHT;
  } catch {
    return null; // unreachable: the caller uses the default for now and asks again later
  }
}
