import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CardProduct } from "@/components/catalogue/ProductCard";
import { RecentlyViewed } from "@/components/product/RecentlyViewed";
import { readRecentlyViewed, recordRecentlyViewed } from "@/lib/recently-viewed";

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
const mockedFetch = vi.fn();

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

function okResponse(items: CardProduct[]): Response {
  return {
    ok: true,
    json: async () => ({ items }),
  } as Response;
}

function deferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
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
  vi.stubGlobal("fetch", mockedFetch);
  mockedFetch.mockReset();
  hookState.reset();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("RecentlyViewed", () => {
  it("renders nothing and records the product id on a first visit", async () => {
    const { initialHtml, finalHtml } = await renderRecentlyViewed(12);

    expect(initialHtml).not.toContain('data-testid="recently-viewed"');
    expect(initialHtml).not.toContain('data-testid="recently-viewed-skeleton"');

    expect(JSON.parse(window.localStorage.getItem(KEY) ?? "[]")).toEqual([12]);

    expect(mockedFetch).not.toHaveBeenCalled();
    expect(finalHtml).not.toContain('data-testid="recently-viewed"');
    expect(finalHtml).not.toContain('data-testid="recently-viewed-skeleton"');
  });

  it("shows previously viewed products in stored order even when the response returns another order", async () => {
    window.localStorage.setItem(KEY, JSON.stringify([5, 2, 4, 1]));
    mockedFetch.mockResolvedValue(okResponse([product(2), product(1), product(5), product(4)]));

    const { finalHtml } = await renderRecentlyViewed(9);

    expect(finalHtml).toContain('data-testid="carousel"');
    expect(finalHtml).toContain('data-title="สินค้าที่ดูล่าสุด"');
    const ids = [...finalHtml.matchAll(/data-testid="product-(\d+)"/g)].map((match) => Number(match[1]));
    expect(ids).toEqual([5, 2, 4, 1]);
    expect(mockedFetch).toHaveBeenCalledWith(
      "/api/recently-viewed/?ids=5,2,4,1",
      expect.objectContaining({ signal: expect.anything() }),
    );
    expect(JSON.parse(window.localStorage.getItem(KEY) ?? "[]")).toEqual([9, 5, 2, 4, 1]);
  });

  it("excludes the current product even when the response returns it", async () => {
    window.localStorage.setItem(KEY, JSON.stringify([7, 8]));
    mockedFetch.mockResolvedValue(okResponse([product(8), product(7)]));

    const { finalHtml } = await renderRecentlyViewed(7);

    expect(finalHtml).toContain('data-testid="product-8"');
    expect(finalHtml).not.toContain('data-testid="product-7"');
    expect(mockedFetch).toHaveBeenCalledWith(
      "/api/recently-viewed/?ids=8",
      expect.objectContaining({ signal: expect.anything() }),
    );
  });

  it("renders nothing when fetch rejects", async () => {
    window.localStorage.setItem(KEY, JSON.stringify([1]));
    mockedFetch.mockRejectedValue(new Error("failed"));

    const { finalHtml } = await renderRecentlyViewed(2);

    expect(mockedFetch).toHaveBeenCalledWith(
      "/api/recently-viewed/?ids=1",
      expect.objectContaining({ signal: expect.anything() }),
    );
    expect(finalHtml).not.toContain('data-testid="recently-viewed"');
    expect(finalHtml).not.toContain('data-testid="recently-viewed-skeleton"');
  });

  it("renders nothing when the response is not ok", async () => {
    window.localStorage.setItem(KEY, JSON.stringify([1]));
    mockedFetch.mockResolvedValue({
      ok: false,
      json: async () => ({ items: [product(1)] }),
    } as Response);

    const { finalHtml } = await renderRecentlyViewed(2);

    expect(mockedFetch).toHaveBeenCalledWith(
      "/api/recently-viewed/?ids=1",
      expect.objectContaining({ signal: expect.anything() }),
    );
    expect(finalHtml).not.toContain('data-testid="recently-viewed"');
    expect(finalHtml).not.toContain('data-testid="recently-viewed-skeleton"');
  });

  it("shows a skeleton while the request is pending and hides it after it resolves", async () => {
    window.localStorage.setItem(KEY, JSON.stringify([1, 2, 3]));
    const pending = deferred<Response>();
    mockedFetch.mockReturnValue(pending.promise);

    const { finalHtml: pendingHtml } = await renderRecentlyViewed(9);

    expect(mockedFetch).toHaveBeenCalledWith(
      "/api/recently-viewed/?ids=1,2,3",
      expect.objectContaining({ signal: expect.anything() }),
    );
    expect(pendingHtml).toContain('data-testid="recently-viewed-skeleton"');
    expect(pendingHtml).toContain('aria-busy="true"');
    expect(pendingHtml).toContain("สินค้าที่ดูล่าสุด");
    expect(pendingHtml).toContain("mt-[33px]");
    expect(pendingHtml).toContain("hidden md:block");
    expect(pendingHtml).not.toContain('data-testid="recently-viewed"');

    pending.resolve(okResponse([product(1), product(2), product(3)]));
    await new Promise((resolve) => setTimeout(resolve, 0));
    hookState.beginRender();
    const resolvedHtml = renderToStaticMarkup(<RecentlyViewed currentId={9} />);

    expect(resolvedHtml).not.toContain('data-testid="recently-viewed-skeleton"');
    expect(resolvedHtml).toContain('data-testid="recently-viewed"');
    const ids = [...resolvedHtml.matchAll(/data-testid="product-(\d+)"/g)].map((match) => Number(match[1]));
    expect(ids).toEqual([1, 2, 3]);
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
