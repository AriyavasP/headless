import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Faq } from "@/components/home/Faq";
import { WhyUs } from "@/components/home/WhyUs";
import { faqs, usps } from "@/config/home";

describe("Faq", () => {
  const html = renderToStaticMarkup(<Faq faqs={faqs} />);

  it("renders four closed details, each summary holding its question", () => {
    expect(html.match(/<details/g)).toHaveLength(4);
    expect(html).not.toMatch(/<details[^>]*\sopen/);
    for (const item of faqs) {
      expect(html).toMatch(new RegExp(`<summary[^>]*><span>Q: ${item.question.replace(/[()?]/g, "\\$&")}</span>`));
    }
  });

  it("has both marks in the DOM, hidden from assistive tech, and no name attribute", () => {
    expect(html.match(/<svg[^>]*aria-hidden="true"/g)).toHaveLength(8);
    expect(html).not.toContain("<details name");
    expect(html).toContain('aria-labelledby="faq-heading"');
  });
});

describe("WhyUs", () => {
  const html = renderToStaticMarkup(<WhyUs usps={usps} />);

  it("shows three items with a title and a description", () => {
    expect(html.match(/<li/g)).toHaveLength(3);
    for (const usp of usps) {
      expect(html).toContain(usp.title);
      expect(html).toContain(usp.text);
    }
    expect(html).toContain("ทำไมต้องซื้อกับเรา ?");
  });
});
