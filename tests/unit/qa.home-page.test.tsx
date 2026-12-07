import { renderToReadableStream } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import HomePage from "@/app/page";
import { WooError, MappingError } from "@/lib/woocommerce/types";
import { MOCK_PRODUCTS } from "@/lib/woocommerce/mock/fixtures";
import { mapProduct } from "@/lib/woocommerce/mappers";

const client = vi.hoisted(() => ({ listBestSellers: vi.fn(), listProducts: vi.fn() }));
vi.mock("@/lib/woocommerce", () => ({ getWooClient: () => client }));

const products = MOCK_PRODUCTS.map(mapProduct);
const page = (p: typeof products) => ({ products: p, total: p.length, totalPages: 1 });

async function render() {
  const stream = await renderToReadableStream(<HomePage />);
  await stream.allReady;
  return new Response(stream).text();
}
const MESSAGE = "โหลดสินค้าส่วนนี้ไม่สำเร็จ";
const STATIC = ["คำถามที่พบบ่อย", "ทำไมต้องซื้อกับเรา ?", "ช่องทางการติดต่อ", "เลือกช้อปผ่านหมวดหมู่", "แบนเนอร์โปรโมชั่น"];

beforeEach(() => {
  client.listBestSellers.mockReset();
  client.listProducts.mockReset();
});

describe("AC-025/AC-026 whole page", () => {
  it("AC-026: best sellers failing leaves the three category sections rendering", async () => {
    client.listBestSellers.mockRejectedValue(new WooError("products: status 500"));
    client.listProducts.mockResolvedValue(page(products.slice(0, 5)));
    const html = await render();
    expect(html.split(MESSAGE).length - 1).toBe(1);
    expect(html).toContain("สินค้าบำรุงผิว");
    expect(html).toMatch(/href="\/product-category\/skincare\/?"/);
    for (const t of STATIC) expect(html).toContain(t);
    expect(html).not.toContain("status 500");
  });

  it("AC-026: categories failing leaves best sellers rendering (3 error sections)", async () => {
    client.listBestSellers.mockResolvedValue(products.slice(0, 10));
    client.listProducts.mockRejectedValue(new MappingError("product: price"));
    const html = await render();
    expect(html.split(MESSAGE).length - 1).toBe(3);
    expect(html).toMatch(/href="\/product\/sample-001\/?"/);
    expect(html).not.toContain("product: price");
    expect(html).toMatch(/href="\/products\/?"/);
  });

  it("AC-025: every product section empty still renders hero, banners, tiles and static blocks, no product sections", async () => {
    client.listBestSellers.mockResolvedValue([]);
    client.listProducts.mockResolvedValue(page([]));
    const html = await render();
    expect(html).not.toContain(MESSAGE);
    expect(html).not.toContain("สินค้าขายดี");
    expect(html).not.toContain("สินค้าบำรุงผิว");
    expect(html).not.toContain("สินค้าอาหารเสริม");
    for (const t of STATIC) expect(html).toContain(t);
    expect(html.match(/<h1/g)?.length).toBe(1);
  });

  it("AC-024: one malformed section does not break others (only the failing category errors)", async () => {
    client.listBestSellers.mockResolvedValue(products.slice(0, 10));
    client.listProducts.mockImplementation(async (o: { categorySlug: string }) => {
      if (o.categorySlug === "healthy") throw new MappingError("product: slug");
      return page(products.slice(0, 5));
    });
    const html = await render();
    expect(html.split(MESSAGE).length - 1).toBe(1);
    expect(html).toContain("สินค้าบำรุงผิว");
  });
});
