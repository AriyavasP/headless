import { cartStrings } from "@/config/strings";
import { formatMoney } from "@/lib/money";
import type { Cart, CartItem } from "@/lib/woocommerce/cart-types";
import type { RedeemProduct } from "./RedeemProducts";

export function lineFlags(item: CartItem): { isGift: boolean; locked: boolean } {
  const isGift = (item.lineSubtotal ?? item.lineTotal).amount === 0;
  return { isGift, locked: isGift || item.quantityEditable === false };
}

export function redeemCards(products: RedeemProduct[], cart: Cart | null): RedeemProduct[] {
  if (!cart || !cart.promotions) return products;
  const promotions = cart.promotions;
  const cards = products.flatMap((product) => {
    const offer = promotions.redeem.find((item) => item.id === product.id);
    if (!offer) return [];
    const price = formatMoney(offer.dealPrice);
    const regular = product.regularPrice ?? product.price;
    const inCart = offer.inCart || cart.items.some((item) => item.id === product.id);
    const blocked = !inCart && !offer.eligible;
    let note: string | null = null;
    if (blocked) {
      if (offer.required.amount > promotions.otherSubtotal.amount) {
        const difference = offer.required.amount - promotions.otherSubtotal.amount;
        note = `${cartStrings.redeemNeedMore} ${formatMoney({ ...offer.required, amount: difference })}`;
      } else if (offer.needs.length > 0) {
        note = `${cartStrings.redeemNeedBrand} ${offer.needs.join(" / ")}`;
      } else {
        note = cartStrings.redeemNotEligible;
      }
    }
    return [
      {
        ...product,
        price,
        regularPrice: regular === price ? null : regular,
        inCart,
        blocked,
        note,
      },
    ];
  });
  return [...cards.filter((card) => !card.blocked), ...cards.filter((card) => card.blocked)];
}

export function redeemProgress(
  cart: Cart | null,
  fallback: { total: number; threshold: number },
): { total: number; threshold: number; reached: boolean } | null {
  if (!cart || !cart.promotions) {
    return { ...fallback, reached: fallback.total >= fallback.threshold };
  }
  const promotions = cart.promotions;
  if (promotions.redeem.length === 0) return null;
  const total = promotions.otherSubtotal.amount;
  if (promotions.redeem.some((offer) => offer.eligible)) {
    return { total, threshold: total, reached: true };
  }
  const next = promotions.redeem
    .map((offer) => offer.required.amount)
    .filter((amount) => amount > total)
    .sort((a, b) => a - b)[0];
  if (next === undefined) return null;
  return { total, threshold: next, reached: false };
}

export function nextGift(cart: Cart | null): number | null {
  if (!cart || !cart.promotions || cart.items.length === 0) return null;
  const member = cart.promotions.member === true;
  const tier = cart.promotions.gifts
    .filter(
      (item) =>
        !item.reached &&
        (item.audience === "all" ||
          (item.audience === "member" && member) ||
          (item.audience === "guest" && !member)),
    )
    .sort((a, b) => a.threshold.amount - b.threshold.amount)[0];
  if (!tier) return null;
  return tier.threshold.amount - tier.subtotal.amount;
}
