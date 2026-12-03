import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ChevronNextIcon, ChevronPrevIcon, PauseIcon, PlayIcon } from "@/components/icons";

describe("autoplay and chevron icons", () => {
  const icons = { PauseIcon, PlayIcon, ChevronPrevIcon, ChevronNextIcon };
  for (const [name, Icon] of Object.entries(icons)) {
    it(`${name} renders a decorative svg`, () => {
      const html = renderToStaticMarkup(<Icon />);
      expect(html).toContain("<svg");
      expect(html).toContain('aria-hidden="true"');
    });
  }

  it("the chevrons use the 7 x 11 reference viewBox", () => {
    expect(renderToStaticMarkup(<ChevronPrevIcon />)).toContain('viewBox="0 0 7 11"');
    expect(renderToStaticMarkup(<ChevronNextIcon />)).toContain('viewBox="0 0 7 11"');
  });
});
