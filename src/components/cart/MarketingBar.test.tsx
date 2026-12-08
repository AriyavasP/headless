import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MarketingBar } from "./MarketingBar";
import { RedeemProducts } from "./RedeemProducts";

const fmt = (n: number) => `฿${n / 100}`;

describe("MarketingBar", () => {
  it("shows how much more to spend and the progress below the threshold", () => {
    const html = renderToStaticMarkup(<MarketingBar total={50000} threshold={200000} reached={false} formatAmount={fmt} />);
    expect(html).toContain("฿1500");
    expect(html).toContain("เพื่อรับสิทธิ์แลกซื้อสุดพิเศษ!");
    expect(html).toContain("width:25%");
  });

  it("shows the congratulation line once reached", () => {
    const html = renderToStaticMarkup(<MarketingBar total={250000} threshold={200000} reached formatAmount={fmt} />);
    expect(html).toContain("ยินดีด้วย");
    expect(html).not.toContain("width:");
  });
});

describe("RedeemProducts", () => {
  const product = { id: 1, name: "A", imageSrc: "/a.jpg", imageAlt: "A", price: "฿390.00", regularPrice: "฿1,690.00", inStock: true };
  it("renders nothing without products", () => {
    expect(renderToStaticMarkup(<RedeemProducts products={[]} addingId={null} onAdd={() => {}} />)).toBe("");
  });
  it("renders the card with struck regular price and an add button", () => {
    const html = renderToStaticMarkup(<RedeemProducts products={[product]} addingId={null} onAdd={() => {}} />);
    expect(html).toContain("แลกซื้อสินค้าราคาพิเศษ");
    expect(html).toContain("<del");
    expect(html).toContain("หยิบใส่ตะกร้า");
  });
  it("disables the button while adding and when out of stock", () => {
    expect(renderToStaticMarkup(<RedeemProducts products={[product]} addingId={1} onAdd={() => {}} />)).toContain("กำลังเพิ่ม");
    expect(renderToStaticMarkup(<RedeemProducts products={[{ ...product, inStock: false }]} addingId={null} onAdd={() => {}} />)).toContain("สินค้าหมด");
  });
});
