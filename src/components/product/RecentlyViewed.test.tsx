import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getWishlistProducts } from "@/app/wishlist/actions";
import type { CardProduct } from "@/components/catalogue/ProductCard";
import { RecentlyViewed } from "@/components/product/RecentlyViewed";
import { readRecentlyViewed, recordRecentlyViewed } from "@/lib/recently-viewed";

vi.mock("@/app/wishlist/actions", () => ({
  getWishlistProducts: vi.fn(),
}));

vi.mock("@/components/home/ProductCarousel", () => ({
  ProductCarousel: ({ title, products }: { title: string; products: Array<{ id: number }> }) => (
    <div data-testid="carousel" data-title={title}>
      {products.map((product) => (
        <span key={product.id} data-testid={`product-${product.id}`} />
      ))}
    </div>
  ),
}));

const hookState = vi.hoisted(() => {
  let slots: unknown[] = [];
  let slotIndex = 0;
  let effects: Array<() => void | (() => void)> = [];

  return {
    reset() {
      slots = [];
      slotIndex = 0;
      effects = [];
    },
    beginRender() {
      slotIndex = 0;
      effects = [];
    },
    useState(initial: unknown): [unknown, (next: unknown) => void] {
      const index = slotIndex++;
      if (!(index in slots)) {
        slots[index] = typeof initial === "function" ? (initial as () => unknown)() : initial;
      }
      const setState = (next: unknown) => {
        const prev = slots[index];
        slots[index] = typeof next === "function" ? (next as (p: unknown) => unknown)(prev) : next;
      };
      return [slots[index], setState];
    },
    useEffect(effect: () => void | (() => void)) {
      effects.push(effect);
    },
    takeEffects() {
      const result = effects;
      effects = [];
      return result;
    },
  };
});

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return {
    ...actual,
    useState: hookState.useState as typeof actual.useState,
    useEffect: hookState.useEffect as typeof actual.useEffect,
  };
});

const KEY = "rea:recently-viewed";
const mockedGetWishlistProducts = vi.mocked(getWishlistProducts);

const storage = new Map<string, string>();
const localStorageMock = {
  getItem(key: string) {
    return storage.get(key) ?? null;
  },
  setItem(key: string, value: string) {
    storage.set(key, value);
  },
  clear() {
    storage.clear();
  },
};

function product(id: number): CardProduct {
  return { id } as CardProduct;
}

async function renderRecentlyViewed(currentId: number) {
  hookState.beginRender();
  const initialHtml = renderToStaticMarkup(<RecentlyViewed currentId={currentId} />);
  const effects = hookState.takeEffects();
  for (const effect of effects) effect();
  await new Promise((resolve) => setTimeout(resolve, 0));
  hookState.beginRender();
  const finalHtml = renderToStaticMarkup(<RecentlyViewed currentId={currentId} />);
  return { initialHtml, finalHtml };
}

beforeEach(() => {
  storage.clear();
  vi.stubGlobal("window", { localStorage: localStorageMock });
  mockedGetWishlistProducts.mockReset();
  hookState.reset();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("RecentlyViewed", () => {
  it("renders nothing and records the product id on a first visit", async () => {
    const { initialHtml, finalHtml } = await renderRecentlyViewed(12);

    expect(initialHtml).not.toContain('data-testid="recently-viewed"');

    expect(JSON.parse(window.localStorage.getItem(KEY) ?? "[]")).toEqual([12]);

    expect(mockedGetWishlistProducts).not.toHaveBeenCalled();
    expect(finalHtml).not.toContain('data-testid="recently-viewed"');
  });

  it("shows previously viewed products in stored order even when the action returns another order", async () => {
    window.localStorage.setItem(KEY, JSON.stringify([5, 2, 4, 1]));
    mockedGetWishlistProducts.mockResolvedValue([product(2), product(1), product(5), product(4)]);

    const { finalHtml } = await renderRecentlyViewed(9);

    expect(finalHtml).toContain('data-testid="carousel"');
    expect(finalHtml).toContain('data-title="สินค้าที่ดูล่าสุด"');
    const ids = [...finalHtml.matchAll(/data-testid="product-(\d+)"/g)].map((match) => Number(match[1]));
    expect(ids).toEqual([5, 2, 4, 1]);
    expect(mockedGetWishlistProducts).toHaveBeenCalledWith([5, 2, 4, 1]);
    expect(JSON.parse(window.localStorage.getItem(KEY) ?? "[]")).toEqual([9, 5, 2, 4, 1]);
  });

  it("excludes the current product even when the action returns it", async () => {
    window.localStorage.setItem(KEY, JSON.stringify([7, 8]));
    mockedGetWishlistProducts.mockResolvedValue([product(8), product(7)]);

    const { finalHtml } = await renderRecentlyViewed(7);

    expect(finalHtml).toContain('data-testid="product-8"');
    expect(finalHtml).not.toContain('data-testid="product-7"');
    expect(mockedGetWishlistProducts).toHaveBeenCalledWith([8]);
  });

  it("renders nothing when the action rejects", async () => {
    window.localStorage.setItem(KEY, JSON.stringify([1]));
    mockedGetWishlistProducts.mockRejectedValue(new Error("failed"));

    const { finalHtml } = await renderRecentlyViewed(2);

    expect(mockedGetWishlistProducts).toHaveBeenCalledWith([1]);
    expect(finalHtml).not.toContain('data-testid="recently-viewed"');
  });
});

describe("recently viewed storage", () => {
  it("caps at 15 ids", () => {
    for (let id = 1; id <= 20; id += 1) {
      recordRecentlyViewed(id);
    }

    expect(readRecentlyViewed()).toEqual([20, 19, 18, 17, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6]);
  });

  it("dedupes ids and filters invalid values", () => {
    window.localStorage.setItem(
      KEY,
      JSON.stringify([1, 2, 1, 3, 2, 0, -1, 1.5, "4", null]),
    );

    expect(readRecentlyViewed()).toEqual([1, 2, 3]);

    recordRecentlyViewed(2);

    expect(readRecentlyViewed()).toEqual([2, 1, 3]);
  });

  it("survives invalid JSON", () => {
    window.localStorage.setItem(KEY, "{bad json");

    expect(readRecentlyViewed()).toEqual([]);

    recordRecentlyViewed(4);

    expect(readRecentlyViewed()).toEqual([4]);
  });
});
