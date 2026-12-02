import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SectionSkeleton } from "@/components/home/SectionSkeleton";

describe("SectionSkeleton", () => {
  const html = renderToStaticMarkup(<SectionSkeleton title="สินค้าขายดี" count={10} />);

  it("holds exactly count placeholder cards", () => {
    expect(html.match(/data-testid="skeleton-card"/g)).toHaveLength(10);
    const five = renderToStaticMarkup(<SectionSkeleton title="สินค้าเพื่อสุขภาพ" count={5} />);
    expect(five.match(/data-testid="skeleton-card"/g)).toHaveLength(5);
  });

  it("shows the title as the section's h2", () => {
    const id = html.match(/<h2 id="([^"]+)"[^>]*>สินค้าขายดี<\/h2>/)?.[1];
    expect(id).toBeTruthy();
    expect(html).toContain(`aria-labelledby="${id}"`);
    expect(html.match(/<h2/g)).toHaveLength(1);
  });

  it("announces loading once", () => {
    expect(html.match(/role="status"/g)).toHaveLength(1);
    expect(html).toMatch(/<div role="status"[^>]*>กำลังโหลด<\/div>/);
  });

  it("pulses only without reduced motion", () => {
    const cards = html.match(/<li [^>]*data-testid="skeleton-card"[^>]*>/g) ?? [];
    expect(cards).toHaveLength(10);
    for (const card of cards) {
      expect(card).toContain("animate-pulse");
      expect(card).toContain("motion-reduce:animate-none");
    }
  });
});
