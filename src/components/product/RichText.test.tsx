import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RichText } from "@/components/product/RichText";

function renderHtml(html: string) {
  return renderToStaticMarkup(<RichText html={html} />);
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("RichText", () => {
  it("adds referrerpolicy to CDN images in development", () => {
    vi.stubEnv("NODE_ENV", "development");
    const doubleQuoted = '<img src="https://cdn.1577shop.co.th/a.jpg" alt="a">';
    const singleQuoted = "<img src='https://cdn.1577shop.co.th/b.jpg' alt='b'>";

    const html = renderHtml(`${doubleQuoted}${singleQuoted}`);

    expect(html).toContain(
      '<img src="https://cdn.1577shop.co.th/a.jpg" alt="a" referrerpolicy="no-referrer">',
    );
    expect(html).toContain(
      "<img src='https://cdn.1577shop.co.th/b.jpg' alt='b' referrerpolicy=\"no-referrer\">",
    );
  });

  it("leaves other-host images unchanged in development", () => {
    vi.stubEnv("NODE_ENV", "development");
    const input = '<img src="https://example.com/a.jpg" alt="a">';

    const html = renderHtml(input);

    expect(html).toContain(input);
    expect(html).not.toContain("referrerpolicy");
  });

  it("does not duplicate an existing referrerpolicy in development", () => {
    vi.stubEnv("NODE_ENV", "development");
    const input = '<img src="https://cdn.1577shop.co.th/a.jpg" referrerpolicy="unsafe-url">';

    const html = renderHtml(input);

    expect(html).toContain(input);
    expect(html.match(/referrerpolicy/g)).toHaveLength(1);
  });

  it("leaves CDN images unchanged in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    const input = '<img src="https://cdn.1577shop.co.th/a.jpg" alt="a">';

    const html = renderHtml(input);

    expect(html).toContain(input);
    expect(html).not.toContain("referrerpolicy");
  });
});
