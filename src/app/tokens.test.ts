import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");

function token(name: string): string {
  const match = css.match(new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!match) throw new Error(`token --color-${name} not found in globals.css`);
  return match[1];
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const WHITE = "#ffffff";

describe("UX-014: token contrast (ux section 7)", () => {
  it("has the live-site hex values", () => {
    expect({
      navy: token("navy"),
      sale: token("sale"),
      sky: token("sky"),
      page: token("page"),
      border: token("border"),
      muted: token("muted"),
      body: token("body"),
      link: token("link"),
    }).toEqual({
      navy: "#001e45",
      sale: "#c61010",
      sky: "#74cee2",
      page: "#f8fafc",
      border: "#e6e8eb",
      muted: "#666666",
      body: "#444444",
      link: "#001633",
    });
  });

  it.each([
    ["white on navy", WHITE, "navy"],
    ["sale on white", "sale", WHITE],
    ["sale on page", "sale", "page"],
    ["muted on page", "muted", "page"],
    ["navy on page", "navy", "page"],
    ["link on sky", "link", "sky"],
    ["body on page", "body", "page"],
  ])("%s meets 4.5:1", (_label, a, b) => {
    const hex = (v: string) => (v.startsWith("#") ? v : token(v));
    expect(contrast(hex(a), hex(b))).toBeGreaterThanOrEqual(4.5);
  });

  it("focus outline colour has at least 3:1 against white", () => {
    const outline = css.match(/:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--color-(\w+)\)/);
    expect(outline).not.toBeNull();
    expect(contrast(token(outline![1]), WHITE)).toBeGreaterThanOrEqual(3);
  });
});

describe("shell tokens (D-1..D-4)", () => {
  it("defines the banner radius and the nav breakpoint", () => {
    expect(css).toMatch(/--radius-banner:\s*12px/);
    expect(css).toMatch(/--breakpoint-nav:\s*75rem/);
  });

  it("pads anchor and focus scrolling below the sticky header", () => {
    expect(css).toMatch(/html\s*\{[^}]*scroll-padding-top:\s*64px/);
    expect(css).toMatch(/@media \(min-width: 75rem\)\s*\{\s*html\s*\{[^}]*scroll-padding-top:\s*70px/);
  });
});
