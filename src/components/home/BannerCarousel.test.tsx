import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BANNERS_PER_VIEW, BannerCarousel } from "@/components/home/BannerCarousel";
import type { Banner } from "@/config/home";

const banners: Banner[] = [
  { image: { file: "a.webp", alt: "แบนเนอร์ ก", width: 1080, height: 1080 }, href: "/products/" },
  { image: { file: "b.webp", alt: "แบนเนอร์ ข", width: 1080, height: 1080 }, href: "/product-category/healthy/" },
  { image: { file: "c.webp", alt: "แบนเนอร์ ค", width: 1080, height: 1080 }, href: "/product-category/skincare/" },
  { image: { file: "d.webp", alt: "แบนเนอร์ ง", width: 1254, height: 1254 }, href: "/products/" },
];

describe("BannerCarousel", () => {
  const html = renderToStaticMarkup(<BannerCarousel banners={banners} />);

  it("renders one link per slide to its configured href", () => {
    expect(html.match(/class="swiper-slide"/g)).toHaveLength(4);
    const links = html.match(/<a [^>]*href="[^"]*"/g) ?? [];
    expect(links).toHaveLength(4);
    expect(links[0]).toMatch(/href="\/products\/?"/);
    expect(links[1]).toMatch(/href="\/product-category\/healthy\/?"/);
    expect(links[2]).toMatch(/href="\/product-category\/skincare\/?"/);
    expect(links[3]).toMatch(/href="\/products\/?"/);
  });

  it("gives every image a non-empty alt, its size and a whole-image fit in a square box", () => {
    const imgs = html.match(/<img [^>]*>/g) ?? [];
    expect(imgs).toHaveLength(4);
    banners.forEach(({ image }, i) => {
      expect(imgs[i]).toContain(`alt="${image.alt}"`);
      expect(imgs[i]).toContain(`width="${image.width}"`);
      expect(imgs[i]).toContain(`height="${image.height}"`);
      expect(imgs[i]).toContain("object-contain");
      expect(imgs[i]).toContain(i === 0 ? 'loading="eager"' : 'loading="lazy"');
    });
    expect(html.match(/<span class="block aspect-square w-full">/g)).toHaveLength(4);
  });

  it("shows the counter, a disabled previous button and an enabled next button", () => {
    expect(html).toContain("1 จาก 4");
    expect(html).toMatch(/<button [^>]*aria-label="ก่อนหน้า แบนเนอร์โปรโมชั่น"[^>]*disabled=""/);
    const next = html.match(/<button [^>]*aria-label="ถัดไป แบนเนอร์โปรโมชั่น"[^>]*>/);
    expect(next?.[0]).not.toContain('disabled=""');
  });

  it("has no autoplay", () => {
    expect(html).not.toMatch(/autoplay/i);
  });

  it("shows 1, 2 and 3 banners from 0, 768 and 1024 px", () => {
    expect(BANNERS_PER_VIEW.map(({ minWidth, slides }) => [minWidth, slides])).toEqual([
      [0, 1],
      [768, 2],
      [1024, 3],
    ]);
  });
});
