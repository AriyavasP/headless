import { loadRedeemProducts } from "@/app/cart/actions";

// Ids of the products in the "redeem" category, kept for 10 minutes so cart edits can tell which lines are
// redeem products without asking the server.
const TTL_MS = 10 * 60 * 1000;
let held: { at: number; ids: number[] } | null = null;
let pending: Promise<number[]> | null = null;

export function cachedRedeemIds(): number[] {
  return held && Date.now() - held.at < TTL_MS ? held.ids : [];
}

export function warmRedeemIds(): Promise<number[]> {
  if (held && Date.now() - held.at < TTL_MS) return Promise.resolve(held.ids);
  pending ??= loadRedeemProducts()
    .then((list) => {
      const ids = list.map((p) => p.id);
      held = { at: Date.now(), ids };
      return ids;
    })
    .finally(() => {
      pending = null;
    });
  return pending;
}
