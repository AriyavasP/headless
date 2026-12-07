import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PriceView } from "@/components/catalogue/PriceView";
import { BestSellersSection } from "@/components/home/BestSellersSection";
import { mapProduct } from "@/lib/woocommerce/mappers";
import { MOCK_PRODUCTS } from "@/lib/woocommerce/mock/fixtures";
import { MappingError, WooError, type Product } from "@/lib/woocommerce/types";

const client = vi.hoisted(() => ({ listBestSellers: vi.fn() }));
vi.mock("@/lib/woocommerce", () => ({ getWooClient: () => client }));

const all = MOCK_PRODUCTS.map(mapProduct);
const productLinks = (html: string) => html.match(/href="\/product\/[^"]+"/g) ?? [];
const MESSAGE = "โหลดสินค้าส่วนนี้ไม่สำเร็จ";

async function bestSellers() {
  return renderToStaticMarkup(await BestSellersSection());
}

beforeEach(() => {
  client.listBestSellers.mockReset();
});

describe("BestSellersSection", () => {
  it("shows 10 product links in source order and no view-all pill", async () => {
    const ten = all.slice(0, 10);
    client.listBestSellers.mockResolvedValue(ten);
    const html = await bestSellers();
    expect(client.listBestSellers).toHaveBeenCalledWith(10);
    // next/link adds the trailing slash only under next.config (build), not in Vitest
    expect(productLinks(html).map((link) => link.replace(/\/?"$/, ""))).toEqual(ten.map((p) => `href="/product/${p.slug}`));
    expect(html).not.toContain("ดูทั้งหมด<");
    expect(html).toContain("สินค้าขายดี");
  });

  it("renders nothing for an empty source", async () => {
    client.listBestSellers.mockResolvedValue([]);
    expect(await bestSellers()).toBe("");
  });

  it.each([new WooError("products: status 500"), new MappingError("product: price")])(
    "shows the section error for %s without leaking it",
    async (error) => {
      client.listBestSellers.mockRejectedValue(error);
      const html = await bestSellers();
      expect(html).toContain(MESSAGE);
      expect(html).toMatch(/href="\/products\/?"/);
      expect(html).not.toMatch(/WooError|MappingError|products: status|product: price|at /);
    },
  );

  it("rethrows a plain Error", async () => {
    client.listBestSellers.mockRejectedValue(new Error("bug"));
    await expect(BestSellersSection()).rejects.toThrow("bug");
  });

  it("shows the sale price markup of PriceView (AC-017)", async () => {
    const sale = all.find((p) => p.onSale);
    if (!sale) throw new Error("fixtures hold no sale product");
    client.listBestSellers.mockResolvedValue([sale]);
    expect(await bestSellers()).toContain(renderToStaticMarkup(<PriceView product={sale} />));
  });
});
