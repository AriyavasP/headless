import type { DrawerCoupon } from "@/app/cart/actions";
import type { RedeemProduct } from "./RedeemProducts";
import type { Cart } from "@/lib/woocommerce/cart-types";

export type DrawerState = {
  open: boolean;
  // loading: waiting for the cart; ready: `cart` is current (null = empty); error: the shop could not be reached
  status: "loading" | "ready" | "error";
  cart: Cart | null;
  coupons: DrawerCoupon[] | null; // null until fetched
  redeem: RedeemProduct[] | null; // null until fetched
  loaded: boolean; // a cart has been shown before, so reopening can show it at once and refresh quietly
  fetch: boolean; // true: the drawer must load the cart itself (header icon); false: a caller is already fetching it
};

let state: DrawerState = { open: false, status: "loading", cart: null, coupons: null, redeem: null, loaded: false, fetch: false };
const listeners = new Set<() => void>();

function set(patch: Partial<DrawerState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export const subscribeDrawer = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
export const getDrawerState = () => state;
const SERVER_STATE: DrawerState = { open: false, status: "loading", cart: null, coupons: null, redeem: null, loaded: false, fetch: false };
// the same object every time: React compares server snapshots by identity
export const getServerDrawerState = (): DrawerState => SERVER_STATE;

/** Open at once. With `cart` (the add-to-cart result) the list shows straight away; otherwise it shows a skeleton. */
export function openDrawer(cart?: Cart | null) {
  if (cart !== undefined) set({ open: true, status: "ready", cart, fetch: false });
  else if (state.loaded) set({ open: true, status: "ready", fetch: true });
  else set({ open: true, status: "loading", fetch: true });
}

/** Open with a skeleton while the caller (add to cart) fetches; it must call setDrawerCart or closeDrawer. */
export const openDrawerPending = () => set({ open: true, status: "loading", fetch: false });
export const closeDrawer = () => set({ open: false });
export const setDrawerCart = (cart: Cart | null) => set({ status: "ready", cart, loaded: true });
/** Store a cart fetched ahead of time (icon hover) without opening or changing what is on screen. */
export const primeDrawer = (cart: Cart | null) => set(state.open ? { cart, loaded: true } : { cart, loaded: true, status: "ready" });
export const setDrawerError = () => set({ status: "error" });
export const setDrawerLoading = () => set({ status: "loading", fetch: false });
export const setDrawerCoupons = (coupons: DrawerCoupon[]) => set({ coupons });
export const setDrawerRedeem = (redeem: RedeemProduct[]) => set({ redeem });
