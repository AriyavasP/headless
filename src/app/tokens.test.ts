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
  it("white on navy meets 4.5:1", () => {
    expect(contrast(WHITE, token("navy"))).toBeGreaterThanOrEqual(4.5);
  });

  it("sale on white meets 4.5:1", () => {
    expect(contrast(token("sale"), WHITE)).toBeGreaterThanOrEqual(4.5);
  });

  it("sale on page background meets 4.5:1", () => {
    expect(contrast(token("sale"), token("page"))).toBeGreaterThanOrEqual(4.5);
  });

  it("muted on page background meets 4.5:1", () => {
    expect(contrast(token("muted"), token("page"))).toBeGreaterThanOrEqual(4.5);
  });

  it("navy on sky meets 4.5:1", () => {
    expect(contrast(token("navy"), token("sky"))).toBeGreaterThanOrEqual(4.5);
  });

  it("focus outline colour has at least 3:1 against white", () => {
    const outline = css.match(/:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--color-(\w+)\)/);
    expect(outline).not.toBeNull();
    expect(contrast(token(outline![1]), WHITE)).toBeGreaterThanOrEqual(3);
  });
});
