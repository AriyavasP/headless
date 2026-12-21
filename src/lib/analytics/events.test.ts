import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildAddToCartEvent,
  buildBeginCheckoutEvent,
  buildPurchaseEvent,
  buildSearchEvent,
  pushEvent,
  trackAddToCart,
} from "./events";

const money = (amount: number, minorUnit = 2) => ({
  amount,
  currency: "THB",
  minorUnit,
});

describe("analytics events", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("builds add_to_cart in major units with quantity 1", () => {
    const event = buildAddToCartEvent({
      id: 42,
      name: "Vitamin C",
      price: money(12500),
      quantity: 3,
    });

    expect(event).toEqual({
      event: "add_to_cart",
      ecommerce: {
        currency: "THB",
        value: 125,
        items: [
          {
            item_id: "42",
            item_name: "Vitamin C",
            price: 125,
            quantity: 1,
          },
        ],
      },
    });
  });

  it("builds begin_checkout from cart items and total", () => {
    const event = buildBeginCheckoutEvent({
      items: [
        {
          id: 7,
          name: "Soap",
          price: money(5000),
          quantity: 2,
        },
      ],
      totals: { total: money(10000) },
    });

    expect(event).toEqual({
      event: "begin_checkout",
      ecommerce: {
        currency: "THB",
        value: 100,
        items: [
          {
            item_id: "7",
            item_name: "Soap",
            price: 50,
            quantity: 2,
          },
        ],
      },
    });
  });

  it("builds purchase with unit price from line total", () => {
    const event = buildPurchaseEvent({
      transactionId: "1577",
      value: money(25000),
      items: [{ name: "Cream", quantity: 2, totalMinor: 25000 }],
    });

    expect(event).toEqual({
      event: "purchase",
      ecommerce: {
        transaction_id: "1577",
        currency: "THB",
        value: 250,
        items: [
          {
            item_name: "Cream",
            price: 125,
            quantity: 2,
          },
        ],
      },
    });
  });

  it("builds search without ecommerce data", () => {
    expect(buildSearchEvent("serum")).toEqual({
      event: "search",
      search_term: "serum",
    });
  });

  it("pushes ecommerce null before ecommerce events", () => {
    const dataLayer: unknown[] = [];
    vi.stubGlobal("window", { dataLayer });

    pushEvent(
      buildAddToCartEvent({
        id: 1,
        name: "Soap",
        price: money(1000),
        quantity: 1,
      }),
    );

    expect(dataLayer).toHaveLength(2);
    expect(dataLayer[0]).toEqual({ ecommerce: null });
    expect(dataLayer[1]).toMatchObject({ event: "add_to_cart" });
  });

  it("does not push ecommerce null before search", () => {
    const dataLayer: unknown[] = [];
    vi.stubGlobal("window", { dataLayer });

    pushEvent(buildSearchEvent("soap"));

    expect(dataLayer).toEqual([{ event: "search", search_term: "soap" }]);
  });

  it("is safe on the server", () => {
    vi.stubGlobal("window", undefined);

    expect(() => pushEvent(buildSearchEvent("soap"))).not.toThrow();
  });

  it("tracks the matching cart item with quantity 1", () => {
    const dataLayer: unknown[] = [];
    vi.stubGlobal("window", { dataLayer });

    trackAddToCart(
      {
        items: [
          {
            id: 1,
            name: "Soap",
            price: money(1000),
            quantity: 4,
          },
          {
            id: 2,
            name: "Cream",
            price: money(2000),
            quantity: 3,
          },
        ],
      },
      2,
    );

    expect(dataLayer).toHaveLength(2);
    expect(dataLayer[1]).toEqual({
      event: "add_to_cart",
      ecommerce: {
        currency: "THB",
        value: 20,
        items: [
          {
            item_id: "2",
            item_name: "Cream",
            price: 20,
            quantity: 1,
          },
        ],
      },
    });
  });
});
