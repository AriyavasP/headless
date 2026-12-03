import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SectionError } from "@/components/home/SectionError";

describe("SectionError", () => {
  const html = renderToStaticMarkup(<SectionError title="สินค้าขายดี" headingId="best-h" />);

  it("shows the title, the message and the link to all products", () => {
    expect(html).toContain("สินค้าขายดี");
    expect(html).toContain("โหลดสินค้าส่วนนี้ไม่สำเร็จ");
    // next/link adds the trailing slash only where next.config trailingSlash applies (build), not in Vitest
    expect(html).toMatch(/<a [^>]*href="\/products\/?"[^>]*>ดูสินค้าทั้งหมด<\/a>/);
  });

  it("labels the section by its heading", () => {
    expect(html).toContain('aria-labelledby="best-h"');
    expect(html).toContain('<h2 id="best-h"');
  });

  it("has no alert role and leaks no error detail", () => {
    expect(html).not.toContain("role=");
    expect(html).not.toContain("Error");
    expect(html).not.toContain("stack");
    expect(html).not.toContain("WooError");
  });
});
