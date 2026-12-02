import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BannerCarousel } from "@/components/home/BannerCarousel";
import type { Banner } from "@/config/home";

const banners: Banner[] = [
  { image: { file: "a.webp", alt: "แบนเนอร์ ก", width: 1080, height: 1080 }, href: "/products/" },
  { image: { file: "b.webp", alt: "แบนเนอร์ ข", width: 2560, height: 850 }, href: "/product-category/healthy/" },
];

describe("BannerCarousel", () => {
  const html = renderToStaticMarkup(<BannerCarousel banners={banners} />);

  it("renders one link per slide to its configured href", () => {
    expect(html.match(/class="swiper-slide"/g)).toHaveLength(2);
    expect(html).toMatch(/<a [^>]*href="\/products\/?"/);
    expect(html).toMatch(/<a [^>]*href="\/product-category\/healthy\/?"/);
  });

  it("gives every image a non-empty alt and its size", () => {
    const imgs = html.match(/<img [^>]*>/g) ?? [];
    expect(imgs).toHaveLength(2);
    expect(imgs[0]).toContain('alt="แบนเนอร์ ก"');
    expect(imgs[0]).toContain('width="1080"');
    expect(imgs[0]).toContain('height="1080"');
    expect(imgs[1]).toContain('alt="แบนเนอร์ ข"');
    expect(imgs[1]).toContain('width="2560"');
    expect(imgs[1]).toContain('height="850"');
    expect(imgs[0]).toContain('loading="eager"');
    expect(imgs[1]).toContain('loading="lazy"');
  });

  it("shows the counter and a disabled previous button", () => {
    expect(html).toContain("1 จาก 2");
    expect(html).toMatch(/<button [^>]*aria-label="ก่อนหน้า แบนเนอร์โปรโมชั่น"[^>]*disabled=""/);
    const next = html.match(/<button [^>]*aria-label="ถัดไป แบนเนอร์โปรโมชั่น"[^>]*>/);
    expect(next?.[0]).not.toContain('disabled=""');
  });
});
