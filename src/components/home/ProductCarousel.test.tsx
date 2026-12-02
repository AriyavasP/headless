import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ProductCarousel } from "@/components/home/ProductCarousel";
import { mapProduct } from "@/lib/woocommerce/mappers";
import { MOCK_PRODUCTS } from "@/lib/woocommerce/mock/fixtures";

const health = MOCK_PRODUCTS.map(mapProduct).filter((p) => p.categories.some((c) => c.slug === "product-health"));

describe("ProductCarousel", () => {
  const html = renderToStaticMarkup(
    <ProductCarousel
      title="สินค้าเพื่อสุขภาพ"
      products={health}
      viewAllHref="/product-category/product-health/"
      headingId="health-h"
    />,
  );

  it("uses a category with exactly 5 products", () => {
    expect(health).toHaveLength(5);
  });

  it("renders one slide per product and no empty slide", () => {
    expect(html.match(/class="swiper-slide"/g)).toHaveLength(5);
  });

  it("links each slide to its product page", () => {
    for (const product of health) {
      // next/link adds the trailing slash only where next.config trailingSlash applies (build), not in Vitest
      expect(html).toMatch(new RegExp(`href="/product/${product.slug}/?"`));
    }
    expect(html.match(/href="\/product\//g)).toHaveLength(5);
  });

  it("puts the view-all pill between the arrows", () => {
    expect(html).toMatch(
      /aria-label="ก่อนหน้า สินค้าเพื่อสุขภาพ"[\s\S]*<a [^>]*href="\/product-category\/product-health\/?"[^>]*>ดูทั้งหมด<\/a>[\s\S]*aria-label="ถัดไป สินค้าเพื่อสุขภาพ"/,
    );
  });

  it("starts with previous disabled", () => {
    expect(html).toMatch(/<button [^>]*aria-label="ก่อนหน้า สินค้าเพื่อสุขภาพ"[^>]*disabled=""/);
    expect(html).not.toMatch(/<button [^>]*aria-label="ถัดไป สินค้าเพื่อสุขภาพ"[^>]*disabled=""/);
  });

  it("labels the section by its h2", () => {
    expect(html).toContain('aria-labelledby="health-h"');
    expect(html).toMatch(/<h2 id="health-h"[^>]*>สินค้าเพื่อสุขภาพ<\/h2>/);
  });

  it("leaves out the view-all pill without a href", () => {
    const bare = renderToStaticMarkup(<ProductCarousel title="สินค้าขายดี" products={health} />);
    expect(bare).not.toContain("ดูทั้งหมด");
    expect(bare).toContain('aria-label="ถัดไป สินค้าขายดี"');
  });
});
