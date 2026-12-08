// Client-side copy of the header cart count, so a click can update the badge before WordPress answers.
// The server value (CartBadge prop) stays the source of truth: it overwrites this on every render and the
// add-to-cart result overwrites it with the exact count.
let count = 0;
const listeners = new Set<() => void>();

export function subscribeCartCount(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const getCartCount = () => count;

export function setCartCount(next: number) {
  if (next === count) return;
  count = Math.max(0, next);
  listeners.forEach((l) => l());
}

export const bumpCartCount = (by: number) => setCartCount(count + by);
