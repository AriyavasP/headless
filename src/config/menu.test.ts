import { describe, expect, it } from "vitest";
import { menuItems } from "./menu";
import { pageTitle } from "./site";
import { countLine, pageLabel } from "./strings";

describe("menuItems", () => {
  it("has the five items in order with exact labels and targets", () => {
    expect(menuItems).toEqual([
      { label: "หน้าแรก", href: "/" },
      { label: "สินค้าทั้งหมด", href: "/products/" },
      { label: "บำรุงผิว", href: "/product-category/skincare/" },
      { label: "เพื่อสุขภาพ", href: "/product-category/product-health/" },
      { label: "อาหารเสริม", href: "/product-category/healthy/" },
    ]);
  });
});

describe("pageTitle", () => {
  it("adds the page number from page 2", () => {
    expect(pageTitle("สินค้าทั้งหมด", 2)).toBe("สินค้าทั้งหมด (หน้า 2) | 1577shop");
  });

  it("leaves page 1 without a page number", () => {
    expect(pageTitle("สินค้าทั้งหมด", 1)).toBe("สินค้าทั้งหมด | 1577shop");
  });
});

describe("countLine", () => {
  it("formats the count with a thousands comma", () => {
    expect(countLine(30)).toBe("30 รายการ");
    expect(countLine(1234)).toBe("1,234 รายการ");
  });
});

describe("pageLabel", () => {
  it("names the page", () => {
    expect(pageLabel(2)).toBe("หน้า 2");
  });
});
