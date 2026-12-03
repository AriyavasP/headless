import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BANNERS_PER_VIEW, BannerCarousel } from "@/components/home/BannerCarousel";
import type { Banner } from "@/config/home";

const banners: Banner[] = [
  { image: { file: "a.webp", alt: "แบนเนอร์ ก", width: 1080, height: 1080 }, href: "/products/" },
  { image: { file: "b.webp", alt: "แบนเนอร์ ข", width: 1080, height: 1080 }, href: "/products/" },
  { image: { file: "c.webp", alt: "แบนเนอร์ ค", width: 1080, height: 1080 }, href: "/products/" },
  { image: { file: "d.webp", alt: "แบนเนอร์ ง", width: 1254, height: 1254 }, href: "/products/" },
  { image: { file: "e.webp", alt: "แบนเนอร์ จ", width: 1080, height: 1080 }, href: "/products/" },
  { image: { file: "f.webp", alt: "แบนเนอร์ ฉ", width: 1040, height: 1040 }, href: "/products/" },
  { image: { file: "g.webp", alt: "แบนเนอร์ ช", width: 1080, height: 1080 }, href: "/products/" },
];

describe("BannerCarousel", () => {
  const html = renderToStaticMarkup(<BannerCarousel banners={banners} />);

  it("renders one ช้อปเลย link per banner, all to /products/, and never wraps an image in a link", () => {
    const links = html.match(/<a [^>]*>/g) ?? [];
    expect(links).toHaveLength(7);
    banners.forEach(({ image }, i) => {
      expect(links[i]).toMatch(/href="\/products\/?"/);
      expect(links[i]).toContain(`aria-label="ช้อปเลย ${image.alt}"`);
    });
    expect(html.match(/>ช้อปเลย<\/a>/g)).toHaveLength(7);
    expect(html).not.toMatch(/<a [^>]*><img/);
  });

  it("gives every image a non-empty alt, its size and a whole-image fit in a clipped square box", () => {
    const imgs = html.match(/<img [^>]*>/g) ?? [];
    expect(imgs).toHaveLength(7);
    banners.forEach(({ image }, i) => {
      expect(imgs[i]).toContain(`alt="${image.alt}"`);
      expect(imgs[i]).toContain(`width="${image.width}"`);
      expect(imgs[i]).toContain(`height="${image.height}"`);
      expect(imgs[i]).toContain("object-contain");
      expect(imgs[i]).toContain(i === 0 ? 'loading="eager"' : 'loading="lazy"');
    });
    expect(html.match(/<div class="group relative aspect-square overflow-hidden rounded-banner">/g)).toHaveLength(7);
  });

  it("has previous and next buttons that are never disabled, and no visible counter", () => {
    const previous = html.match(/<button [^>]*aria-label="ก่อนหน้า แบนเนอร์โปรโมชั่น"[^>]*>/);
    const next = html.match(/<button [^>]*aria-label="ถัดไป แบนเนอร์โปรโมชั่น"[^>]*>/);
    expect(previous?.[0]).toBeDefined();
    expect(next?.[0]).toBeDefined();
    expect(previous?.[0]).not.toContain('disabled=""');
    expect(next?.[0]).not.toContain('disabled=""');
    expect(html).not.toContain("1 จาก 7");
  });

  it("renders seven named dots and the pause button", () => {
    for (let n = 1; n <= 7; n += 1) {
      expect(html).toContain(`aria-label="ไปที่แบนเนอร์ ${n}"`);
    }
    expect(html).toContain('aria-label="หยุดเลื่อนอัตโนมัติ"');
  });

  it("renders nothing when the banner list is empty", () => {
    expect(renderToStaticMarkup(<BannerCarousel banners={[]} />)).toBe("");
  });

  it("shows 1, 2 and 3 banners from 0, 768 and 1024 px", () => {
    expect(BANNERS_PER_VIEW.map(({ minWidth, slides }) => [minWidth, slides])).toEqual([
      [0, 1],
      [768, 2],
      [1024, 3],
    ]);
  });
});
