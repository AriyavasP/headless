import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DotSpinner } from "./DotSpinner";

describe("DotSpinner", () => {
  const html = renderToStaticMarkup(<DotSpinner />);

  it("draws a ring of eight dots, hidden from screen readers", () => {
    expect(html.match(/dot-spinner-dot/g)).toHaveLength(8);
    expect(html).toMatch(/aria-hidden="true"[^>]*data-testid="dot-spinner"/);
  });

  it("uses the requested diameter", () => {
    expect(renderToStaticMarkup(<DotSpinner size={44} />)).toContain("width:44px;height:44px");
  });

  it("picks white dots for a dark background and navy dots otherwise", () => {
    expect(renderToStaticMarkup(<DotSpinner tone="light" />)).toContain("bg-white");
    expect(html).toContain("bg-navy");
  });
});
