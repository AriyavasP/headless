import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ProductGallery } from "@/components/product/ProductGallery";
import { strings, thumbnailLabel, videoLabel } from "@/config/strings";
import { mapProduct } from "@/lib/woocommerce/mappers";
import type { Image, ProductVideo } from "@/lib/woocommerce/types";

const images: Image[] = [
  { id: 1, src: "https://cdn.example.com/one.jpg", alt: "one" },
  { id: 2, src: "https://cdn.example.com/two.jpg", alt: "two" },
];

const video: ProductVideo = {
  src: "https://cdn.example.com/clip.mp4",
  poster: "https://cdn.example.com/poster.jpg",
};

function renderGallery(props: { images: Image[]; video?: ProductVideo }) {
  return renderToStaticMarkup(<ProductGallery images={props.images} video={props.video} name="Test" />);
}

function rawProduct(extensions?: unknown) {
  return {
    id: 1,
    name: "Test product",
    slug: "test-product",
    sku: "SKU-1",
    short_description: "",
    description: "",
    on_sale: false,
    is_in_stock: true,
    prices: {
      price: "10000",
      regular_price: "10000",
      sale_price: "",
      currency_code: "THB",
      currency_minor_unit: 2,
    },
    images: [],
    categories: [],
    ...(extensions !== undefined ? { extensions } : {}),
  };
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("ProductGallery video", () => {
  it("renders the video as the second slide and second thumbnail", () => {
    const html = renderGallery({ images, video });
    const stageStart = html.indexOf('data-testid="gallery-box"');
    expect(stageStart).toBeGreaterThan(-1);
    const stage = html.slice(stageStart);
    const firstImage = stage.indexOf('src="https://cdn.example.com/one.jpg"');
    const videoSrc = stage.indexOf('src="https://cdn.example.com/clip.mp4"');
    const secondImage = stage.indexOf('src="https://cdn.example.com/two.jpg"');

    expect(firstImage).toBeGreaterThan(-1);
    expect(videoSrc).toBeGreaterThan(firstImage);
    expect(secondImage).toBeGreaterThan(videoSrc);
    expect(html).toContain(`aria-label="${videoLabel(2, 3)}"`);
    expect(html).toContain(`aria-label="${thumbnailLabel(1, 3)}"`);
    expect(html).toContain(`aria-label="${thumbnailLabel(3, 3)}"`);
  });

  it("uses the single item branch for a video without images", () => {
    const html = renderGallery({ images: [], video });

    expect(html).toContain("https://cdn.example.com/clip.mp4");
    expect(html).toContain(`aria-label="${strings.galleryPlayVideo}"`);
    expect(html).not.toContain(strings.galleryPrevious);
    expect(html).not.toContain("swiper-slide");
    expect(html).not.toContain(videoLabel(1, 1));
    expect(html).not.toContain('aria-label="ขยายรูป"');
  });

  it("keeps the no-video gallery unchanged", () => {
    const html = renderGallery({ images });

    expect(html).not.toContain("<video");
    expect(html).not.toContain(strings.galleryPlayVideo);
    expect(html).not.toContain("วิดีโอ");
    expect(html).toContain(`aria-label="${thumbnailLabel(1, 2)}"`);
    expect(html).toContain(`aria-label="${thumbnailLabel(2, 2)}"`);
    expect(html).toContain(`aria-label="${strings.galleryPrevious}"`);
    expect(html).toContain(`aria-label="${strings.galleryNext}"`);

    const single = renderGallery({ images: [images[0]] });
    expect(single).not.toContain("swiper-slide");
    expect(single).not.toContain(strings.galleryPrevious);
    expect(single).toContain("https://cdn.example.com/one.jpg");
  });

  it("does not autoplay and preloads no video data", () => {
    const html = renderGallery({ images: [images[0]], video });
    const videoTag = html.match(/<video[^>]*>/)?.[0] ?? "";

    expect(videoTag).toContain('preload="none"');
    expect(videoTag).toContain("playsInline");
    expect(videoTag).toContain(`poster="${video.poster}"`);
    expect(videoTag).not.toContain("autoplay");
    expect(videoTag).not.toContain("controls");
  });
});

describe("mapProduct video", () => {
  beforeEach(() => {
    vi.stubEnv("PUBLIC_URL", "");
    vi.stubEnv("WOOCOMMERCE_BASE_URL", "");
  });

  it("accepts valid absolute and root-relative videos with a poster", () => {
    const absolute = mapProduct(rawProduct({ rea: { video } }));
    expect(absolute.video).toEqual(video);

    const relative = mapProduct(
      rawProduct({ rea: { video: { src: "/uploads/clip.MP4", poster: "https://cdn.example.com/poster.jpg" } } }),
    );
    expect(relative.video).toEqual({
      src: "/uploads/clip.MP4",
      poster: "https://cdn.example.com/poster.jpg",
    });
  });

  it("accepts a signed URL with a query string and omits an empty poster", () => {
    const src = "https://cdn.example.com/clip.mp4?X-Amz-Signature=abc&Expires=123";
    const product = mapProduct(rawProduct({ rea: { video: { src, poster: "" } } }));
    expect(product.video).toEqual({ src });
  });

  it("omits the video when extensions are absent", () => {
    const product = mapProduct(rawProduct());
    expect(product.video).toBeUndefined();
  });

  it("omits a null video", () => {
    const product = mapProduct(rawProduct({ rea: { video: null } }));
    expect(product.video).toBeUndefined();
  });

  it("omits a non-mp4 video", () => {
    const product = mapProduct(
      rawProduct({ rea: { video: { src: "https://cdn.example.com/clip.webm", poster: video.poster } } }),
    );
    expect(product.video).toBeUndefined();
  });

  it("omits a javascript URL", () => {
    const product = mapProduct(
      rawProduct({ rea: { video: { src: "javascript:alert(1)//clip.mp4", poster: video.poster } } }),
    );
    expect(product.video).toBeUndefined();
  });

  it("removes duplicate images with the same id, keeping the first occurrence", () => {
    const product = mapProduct({
      ...rawProduct(),
      images: [
        { id: 10, src: "https://cdn.example.com/first.jpg", alt: "first" },
        { id: 11, src: "https://cdn.example.com/second.jpg", alt: "second" },
        { id: 10, src: "https://cdn.example.com/duplicate.jpg", alt: "duplicate" },
      ],
    });

    expect(product.images).toEqual([
      { id: 10, src: "https://cdn.example.com/first.jpg", alt: "first" },
      { id: 11, src: "https://cdn.example.com/second.jpg", alt: "second" },
    ]);
  });
});
