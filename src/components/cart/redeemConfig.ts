import { loadRedeemMinBaht, loadRedeemProducts } from "@/app/cart/actions";
import { REDEEM_MIN_BAHT } from "@/config/home";

// What the cart needs to know about redeem products: their ids and the threshold the shop owner set in
// WooCommerce. Held for 10 minutes; until it arrives (or when the shop cannot be reached) the default applies.
const TTL_MS = 10 * 60 * 1000;

type Config = { ids: number[]; minBaht: number };
let held: { at: number; config: Config } | null = null;
let snapshot: Config = { ids: [], minBaht: REDEEM_MIN_BAHT };
let pending: Promise<Config> | null = null;
const listeners = new Set<() => void>();

export const subscribeRedeemConfig = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
/** Stable between changes, so it can feed useSyncExternalStore. */
export const getRedeemConfig = (): Config => snapshot;

export const cachedRedeemIds = () => snapshot.ids;
export const cachedRedeemMinBaht = () => snapshot.minBaht;

export function warmRedeemConfig(): Promise<Config> {
  if (held && Date.now() - held.at < TTL_MS) return Promise.resolve(held.config);
  pending ??= Promise.all([loadRedeemProducts(), loadRedeemMinBaht()])
    .then(([products, setting]) => {
      const config = { ids: products.map((p) => p.id), minBaht: setting ?? snapshot.minBaht };
      // an unreachable shop is not remembered, so the next call asks again
      if (setting !== null) held = { at: Date.now(), config };
      if (config.minBaht !== snapshot.minBaht || config.ids.join() !== snapshot.ids.join()) {
        snapshot = config;
        listeners.forEach((l) => l());
      }
      return config;
    })
    .finally(() => {
      pending = null;
    });
  return pending;
}
