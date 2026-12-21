export type MoneyLike = {
  amount: number;
  currency: string;
  minorUnit: number;
};

export type AnalyticsItem = {
  item_id: string;
  item_name: string;
  price: number;
  quantity: number;
};

export type DataLayerEvent = Record<string, unknown>;

export type CartItemLike = {
  id: number | string;
  name: string;
  price: MoneyLike;
  quantity: number;
};

export type PurchaseItemLike = {
  name: string;
  quantity: number;
  totalMinor: number;
};

type DataLayerWindow = Window & { dataLayer?: unknown[] };

export function toMajorUnits(money: MoneyLike): number {
  return money.amount / 10 ** money.minorUnit;
}

function toGA4Item(item: CartItemLike, quantity = item.quantity): AnalyticsItem {
  return {
    item_id: String(item.id),
    item_name: item.name,
    price: toMajorUnits(item.price),
    quantity,
  };
}

export function buildAddToCartEvent(
  item: CartItemLike,
  quantity = 1,
): DataLayerEvent {
  const gaItem = toGA4Item(item, quantity);

  return {
    event: "add_to_cart",
    ecommerce: {
      currency: item.price.currency,
      value: gaItem.price * gaItem.quantity,
      items: [gaItem],
    },
  };
}

export function buildBeginCheckoutEvent(cart: {
  items: CartItemLike[];
  totals: { total: MoneyLike };
}): DataLayerEvent {
  const total = cart.totals.total;

  return {
    event: "begin_checkout",
    ecommerce: {
      currency: total.currency,
      value: toMajorUnits(total),
      items: cart.items.map((item) => toGA4Item(item)),
    },
  };
}

export function buildPurchaseEvent({
  transactionId,
  value,
  items,
}: {
  transactionId: string;
  value: MoneyLike;
  items: PurchaseItemLike[];
}): DataLayerEvent {
  const gaItems = items.map((item) => {
    const lineTotal = item.totalMinor / 10 ** value.minorUnit;
    const price = item.quantity > 0 ? lineTotal / item.quantity : lineTotal;

    return {
      item_name: item.name,
      price,
      quantity: item.quantity,
    };
  });

  return {
    event: "purchase",
    ecommerce: {
      transaction_id: transactionId,
      currency: value.currency,
      value: toMajorUnits(value),
      items: gaItems,
    },
  };
}

export function buildSearchEvent(searchTerm: string): DataLayerEvent {
  return {
    event: "search",
    search_term: searchTerm,
  };
}

export function pushEvent(event: DataLayerEvent): void {
  if (typeof window === "undefined") return;

  const dataLayerWindow = window as DataLayerWindow;
  const dataLayer = dataLayerWindow.dataLayer ?? [];
  dataLayerWindow.dataLayer = dataLayer;

  if (event.ecommerce !== null && event.ecommerce !== undefined) {
    dataLayer.push({ ecommerce: null });
  }

  dataLayer.push(event);
}

export function trackAddToCart(
  cart: { items: CartItemLike[] },
  productId: number,
): void {
  const item = cart.items.find((cartItem) => cartItem.id === productId);
  if (!item) return;

  pushEvent(buildAddToCartEvent(item, 1));
}
