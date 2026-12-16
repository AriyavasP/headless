"use client";

import { useRef, useState } from "react";
import { removeCartItem, removeCoupon, replaceCoupon, updateCartItem } from "@/app/cart/actions";
import { cartStrings } from "@/config/strings";
import type { Cart } from "@/lib/woocommerce/cart-types";
import { findCoupon } from "./couponCache";
import { cartErrorMessage } from "./messages";
import { cachedRedeemIds, cachedRedeemMinBaht } from "./redeemConfig";
import { meetsMinSpend, redeemLossCount, redeemKeysToDrop, withCoupon, withoutCoupon, withoutItem, withQuantity } from "./optimistic";

export type Notice = { kind: "status" | "alert"; message: string };
type Result = { ok: true; cart: Cart } | { ok: false; code: string; cart?: Cart };

const MAX_QUANTITY = 9999;
const MERGE_MS = 400;

/**
 * Cart edits that show their result at once and reconcile with WooCommerce afterwards.
 * - the screen changes from a local estimate (see optimistic.ts); the server's cart replaces it when it answers
 * - quantity taps on one line merge into one request (the last number wins)
 * - requests run one after another (WooCommerce keeps a single cart per session)
 * - a failed request puts back the cart as it was (or the server's cart when it sent one) and shows a message
 */
export function useCartEditor({
  getCart,
  setCart,
  notify,
  onCount,
}: {
  getCart: () => Cart | null;
  setCart: (cart: Cart) => void;
  notify: (notice: Notice | null) => void;
  onCount?: (count: number) => void;
}) {
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const wanted = useRef(new Map<string, number>());
  const fires = useRef(new Map<string, () => void>()); // what each pending quantity timer will do, so it can run early
  const bases = useRef(new Map<string, Cart>()); // the cart before the first tap of a burst, to go back to on failure
  const chain = useRef<Promise<unknown>>(Promise.resolve());
  const inFlight = useRef(0);
  const [couponBusy, setCouponBusy] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<{ run: () => void } | null>(null);

  const busy = () => inFlight.current > 0 || timers.current.size > 0;
  // reactive copy of busy(), so the screen can show that the numbers are still being confirmed by the shop
  const [syncing, setSyncing] = useState(false);
  const sync = () => setSyncing(busy());
  // lines whose removal is waiting for the shop: they stay on screen, marked busy, until the shop confirms
  const [removing, setRemoving] = useState<ReadonlySet<string>>(new Set());
  const markRemoving = (key: string, on: boolean) =>
    setRemoving((prev) => {
      const next = new Set(prev);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });

  /** Send waiting quantity changes now, so a later action reaches the server after them, in the order the user made them. */
  function flushQuantities() {
    for (const [key, fire] of [...fires.current]) {
      clearTimeout(timers.current.get(key));
      fire();
    }
  }

  const dropping = useRef(new Set<string>());

  function commit(cart: Cart) {
    setCart(cart);
    onCount?.(cart.itemsCount);
  }

  /**
   * Redeem products are only for carts that reach the threshold without them. When an edit takes the cart under it,
   * the redeem lines leave too: at once on screen, and by their own requests behind the edit.
   */
  function pruneRedeem(cart: Cart): Cart {
    const keys = redeemKeysToDrop(cart, cachedRedeemIds(), cachedRedeemMinBaht() * 10 ** cart.totals.total.minorUnit);
    let next = cart;
    for (const key of keys) {
      next = withoutItem(next, key);
      if (dropping.current.has(key)) continue;
      dropping.current.add(key);
      void enqueue(async () => {
        try {
          const result = await removeCartItem(key);
          if (result.ok && inFlight.current <= 1 && timers.current.size === 0) commit(result.cart);
        } catch {
          // the next refresh shows what is really in the cart
        } finally {
          dropping.current.delete(key);
        }
      });
    }
    return next;
  }

  function enqueue<T>(job: () => Promise<T>): Promise<T | undefined> {
    inFlight.current += 1;
    sync();
    const run = chain.current.then(job, job);
    chain.current = run.catch(() => undefined);
    return run.catch(() => undefined).finally(() => {
      inFlight.current -= 1;
      sync();
    }) as Promise<T | undefined>;
  }

  /** Apply a server answer. Returns true on success. Older answers do not overwrite newer local edits. */
  function settle(result: Result, previous: Cart | null, success?: string): boolean {
    if (result.ok) {
      if (inFlight.current <= 1 && timers.current.size === 0) commit(pruneRedeem(result.cart));
      else onCount?.(result.cart.itemsCount);
      if (success) notify({ kind: "status", message: success });
      return true;
    }
    // an older failure must not wipe newer edits that are still on screen; their answers bring the true cart
    const newerWork = inFlight.current > 1 || timers.current.size > 0;
    if (!newerWork) {
      if (result.cart) commit(result.cart);
      else if (previous) commit(previous);
    }
    notify({ kind: "alert", message: cartErrorMessage(result.code) });
    return false;
  }

  function networkFailure(previous: Cart | null) {
    if (previous && inFlight.current <= 1 && timers.current.size === 0) commit(previous);
    notify({ kind: "alert", message: cartStrings.networkError });
  }

  function applyRemove(key: string): void {
    const cart = getCart();
    if (!cart || !cart.items.some((i) => i.key === key)) return;
    clearTimeout(timers.current.get(key));
    timers.current.delete(key);
    fires.current.delete(key);
    wanted.current.delete(key);
    bases.current.delete(key);
    flushQuantities();
    notify(null);
    // no local guess: the line stays (busy) and leaves when WooCommerce answers, so it never leaves and comes back
    if (removing.has(key)) return;
    markRemoving(key, true);
    void enqueue(async () => {
      try {
        settle(await removeCartItem(key), cart, cartStrings.itemRemoved);
      } catch {
        networkFailure(cart);
      } finally {
        markRemoving(key, false);
      }
    });
  }

  function remove(key: string): boolean {
    const cart = getCart();
    if (!cart || !cart.items.some((i) => i.key === key)) return true;
    const item = cart.items.find((i) => i.key === key);
    if (!item) return true;
    const isRedeem = cachedRedeemIds().includes(item.id);
    if (!isRedeem && !removing.has(key)) {
      const next = withoutItem(cart, key);
      const loss = redeemLossCount(next, cachedRedeemIds(), cachedRedeemMinBaht() * 10 ** cart.totals.total.minorUnit);
      if (loss > 0) {
        setPendingConfirm({ run: () => applyRemove(key) });
        return false;
      }
    }
    applyRemove(key);
    return true;
  }

  function applySetQuantity(key: string, quantity: number): void {
    const cart = getCart();
    if (!cart || quantity < 1 || quantity > MAX_QUANTITY) return;
    const before = cart.items.find((i) => i.key === key)?.quantity;
    if (before === undefined) return;
    if (!bases.current.has(key)) bases.current.set(key, cart);
    notify(null);
    commit(pruneRedeem(withQuantity(cart, key, quantity)));
    wanted.current.set(key, quantity);
    clearTimeout(timers.current.get(key));
    const fire = () => {
      timers.current.delete(key);
      fires.current.delete(key);
      sync();
      const target = wanted.current.get(key);
      wanted.current.delete(key);
      const rollback = bases.current.get(key) ?? null;
      bases.current.delete(key);
      if (target === undefined) return;
      void enqueue(async () => {
        try {
          settle(await updateCartItem(key, target), rollback, cartStrings.quantityUpdated);
        } catch {
          networkFailure(rollback);
        }
      });
    };
    fires.current.set(key, fire);
    timers.current.set(key, setTimeout(fire, MERGE_MS));
    sync();
  }

  function setQuantity(key: string, quantity: number): void {
    const cart = getCart();
    if (!cart || quantity < 1 || quantity > MAX_QUANTITY) return;
    const before = cart.items.find((i) => i.key === key)?.quantity;
    if (before === undefined) return;
    if (quantity < before) {
      const next = withQuantity(cart, key, quantity);
      const loss = redeemLossCount(next, cachedRedeemIds(), cachedRedeemMinBaht() * 10 ** cart.totals.total.minorUnit);
      if (loss > 0) {
        setPendingConfirm({ run: () => applySetQuantity(key, quantity) });
        return;
      }
    }
    applySetQuantity(key, quantity);
  }

  /** Resolves true when the coupon was applied. A coupon known from the cached list shows its discount at once. */
  async function applyCoupon(code: string): Promise<boolean> {
    const cart = getCart();
    if (!cart) return false;
    const existing = cart.coupons.map((c) => c.code);
    if (existing.some((c) => c.toLowerCase() === code.toLowerCase())) return true;
    flushQuantities();
    notify(null);
    const known = findCoupon(code);
    const terms = known && { discountType: known.discountType, amount: known.amount, minSpend: known.minSpendAmount };
    if (known && terms && meetsMinSpend(cart, terms)) commit(pruneRedeem(withCoupon(cart, known.code, terms)));
    else setCouponBusy(code);
    const ok = await enqueue(async () => {
      try {
        return settle(await replaceCoupon(code, existing), cart, cartStrings.couponApplied);
      } catch {
        networkFailure(cart);
        return false;
      }
    });
    setCouponBusy(null);
    return ok === true;
  }

  function dropCoupon(code: string): void {
    const cart = getCart();
    if (!cart) return;
    flushQuantities();
    notify(null);
    commit(pruneRedeem(withoutCoupon(cart, code)));
    void enqueue(async () => {
      try {
        settle(await removeCoupon(code), cart, cartStrings.couponRemoved);
      } catch {
        networkFailure(cart);
      }
    });
  }

  const redeemLoss = {
    open: pendingConfirm !== null,
    confirm: () => {
      const action = pendingConfirm;
      setPendingConfirm(null);
      action?.run();
    },
    cancel: () => setPendingConfirm(null),
  };

  return { remove, setQuantity, applyCoupon, removeCoupon: dropCoupon, couponBusy, busy, syncing, removing, redeemLoss };
}
