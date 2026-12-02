import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CategoryTiles } from "@/components/home/CategoryTiles";
import { HeroCards } from "@/components/home/HeroCards";
import { categoryTiles, heroCards } from "@/config/home";

const links = (html: string) => [...html.matchAll(/<a [^>]*>/g)].map((m) => m[0]);
const imgs = (html: string) => [...html.matchAll(/<img [^>]*>/g)].map((m) => m[0]);

describe("HeroCards", () => {
  const html = renderToStaticMarkup(<HeroCards cards={heroCards} />);

  it("renders one link per card, named ช้อปเลย plus the label, to the config href", () => {
    const found = links(html);
    expect(found).toHaveLength(3);
    heroCards.forEach((card, i) => {
      expect(found[i]).toContain(`aria-label="ช้อปเลย ${card.label}"`);
      expect(found[i]).toMatch(/href="\/products\/?"/);
    });
  });

  it("loads exactly the first image eagerly", () => {
    const found = imgs(html);
    expect(found).toHaveLength(3);
    expect(found.filter((i) => i.includes('loading="eager"'))).toHaveLength(1);
    expect(found.filter((i) => i.includes('fetchPriority="high"') || i.includes('fetchpriority="high"'))).toHaveLength(1);
    expect(found[0]).toContain('loading="eager"');
    expect(found.slice(1).every((i) => i.includes('loading="lazy"'))).toBe(true);
  });

  it("gives every image width, height and an empty alt", () => {
    for (const img of imgs(html)) {
      expect(img).toMatch(/width="\d+"/);
      expect(img).toMatch(/height="\d+"/);
      expect(img).toContain('alt=""');
    }
  });
});

describe("CategoryTiles", () => {
  const html = renderToStaticMarkup(<CategoryTiles tiles={categoryTiles} />);

  it("has the section heading", () => {
    expect(html).toMatch(/<h2 [^>]*>เลือกช้อปผ่านหมวดหมู่<\/h2>/);
    expect(html).toContain('aria-labelledby="category-tiles-heading"');
  });

  it("links each tile to its category, named ช้อปเลย plus the label once", () => {
    const expected = [
      ["/product-category/skincare", "ผลิตภัณฑ์บำรุงผิว"],
      ["/product-category/product-health", "ผลิตภัณฑ์เพื่อสุขภาพ"],
      ["/product-category/healthy", "ผลิตภัณฑ์อาหารเสริม"],
    ];
    const found = links(html);
    expect(found).toHaveLength(3);
    expected.forEach(([href, label], i) => {
      expect(found[i]).toMatch(new RegExp(`href="${href}/?"`));
      const name = found[i].match(/aria-label="([^"]*)"/)?.[1] ?? "";
      expect(name.startsWith("ช้อปเลย")).toBe(true);
      expect(name.split(label)).toHaveLength(2);
    });
  });

  it("gives every tile image width, height and an empty alt, all lazy", () => {
    const found = imgs(html);
    expect(found).toHaveLength(3);
    for (const img of found) {
      expect(img).toMatch(/width="\d+"/);
      expect(img).toMatch(/height="\d+"/);
      expect(img).toContain('alt=""');
      expect(img).toContain('loading="lazy"');
    }
  });
});
