import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ContactSection } from "@/components/home/ContactSection";
import { Faq } from "@/components/home/Faq";
import { WhyUs } from "@/components/home/WhyUs";
import { socialLinks } from "@/config/footer";
import { faqs, usps } from "@/config/home";

describe("Faq", () => {
  const html = renderToStaticMarkup(<Faq faqs={faqs} />);

  it("renders four closed details, each summary holding its question", () => {
    expect(html.match(/<details/g)).toHaveLength(4);
    expect(html).not.toMatch(/<details[^>]*\sopen/);
    for (const item of faqs) {
      expect(html).toMatch(new RegExp(`<summary[^>]*><span>${item.question.replace(/[()?]/g, "\\$&")}</span>`));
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

describe("ContactSection", () => {
  const html = renderToStaticMarkup(<ContactSection />);

  it("shows the company data with tel: and mailto: links", () => {
    expect(html).toContain("บริษัท 1577 อินฟินิท จำกัด");
    expect(html).toContain("เลขที่ 111 ถนนประเสริฐมนูกิจ แขวงคลองกุ่ม เขตบึงกุ่ม กรุงเทพมหานคร 10240");
    expect(html).toContain('href="tel:1577"');
    expect(html).toContain('href="mailto:info@1577shop.co.th"');
  });

  it("has one link per social entry with the footer href", () => {
    for (const social of socialLinks) {
      expect(html).toContain(`href="${social.href}"`);
      expect(html).toContain(`>${social.label}</a>`);
    }
  });
});
