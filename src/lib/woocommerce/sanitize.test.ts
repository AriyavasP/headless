import { describe, expect, it } from "vitest";
import { mapPost } from "./posts";
import { sanitizeWpHtml } from "./sanitize";

describe("sanitizeWpHtml", () => {
  it("removes script elements and inline event handlers", () => {
    const out = sanitizeWpHtml(
      '<p>Hello</p><script>alert("xss")</script><img src="https://cdn.example.com/a.jpg" onerror="alert(1)" alt="A">',
    );

    expect(out).toContain("<p>Hello</p>");
    expect(out).not.toContain("<script");
    expect(out).not.toContain("alert");
    expect(out).not.toContain("onerror");
    expect(out).toContain('src="https://cdn.example.com/a.jpg"');
  });

  it("removes javascript: hrefs in any casing and entity encoded forms", () => {
    const out = sanitizeWpHtml(
      '<a href="JaVaScRiPt:alert(1)">Mixed</a><a href="java&#115;cript:alert(1)">Encoded</a><a href="https://example.com">Safe</a>',
    );

    expect(out).not.toMatch(/javascript:/i);
    expect(out).not.toContain("alert(1)");
    expect(out).toContain('href="https://example.com"');
  });

  it("removes data: image sources", () => {
    const out = sanitizeWpHtml('<img src="data:image/png;base64,AAAA" alt="Pixel">');

    expect(out).not.toContain("data:");
    expect(out).toContain('alt="Pixel"');
  });

  it("drops form controls", () => {
    const out = sanitizeWpHtml(
      '<form action="/submit"><input name="email"><button>Send</button></form><p>Thanks</p>',
    );

    expect(out).not.toMatch(/<(?:form|input|button)\b/i);
    expect(out).toContain("<p>Thanks</p>");
  });

  it("removes disallowed iframes completely and keeps youtube embeds", () => {
    const evil = sanitizeWpHtml('<iframe src="https://evil.example.com/embed"></iframe><p>After</p>');
    expect(evil).not.toContain("<iframe");
    expect(evil).toContain("<p>After</p>");

    const relative = sanitizeWpHtml('<iframe src="/embed"></iframe>');
    expect(relative).not.toContain("<iframe");

    const youtube = sanitizeWpHtml(
      '<iframe src="https://www.youtube.com/embed/abc123" width="560" height="315" allowfullscreen></iframe>',
    );
    expect(youtube).toContain("<iframe");
    expect(youtube).toContain('src="https://www.youtube.com/embed/abc123"');
    expect(youtube).toContain("allowfullscreen");
  });

  it("removes url() from styles while keeping safe declarations", () => {
    const out = sanitizeWpHtml(
      '<p style="color: red; background-color: url(https://evil.example/x.png); text-align: center">Styled</p>',
    );

    expect(out).not.toContain("url(");
    expect(out).not.toContain("background-color");
    expect(out).toMatch(/color\s*:\s*red/);
    expect(out).toMatch(/text-align\s*:\s*center/);
  });

  it("removes utility classes while keeping allowed class prefixes", () => {
    const out = sanitizeWpHtml('<p class="fixed inset-0 alignleft wp-block-paragraph">Cls</p>');

    expect(out).not.toContain("fixed");
    expect(out).not.toContain("inset-0");
    expect(out).toContain("alignleft");
    expect(out).toContain("wp-block-paragraph");
  });

  it("keeps table cell spans and image attributes", () => {
    const out = sanitizeWpHtml(
      '<table><tbody><tr><td colspan="2" rowspan="3">Cell</td></tr></tbody></table>' +
        '<img src="https://cdn.example.com/a.jpg" srcset="https://cdn.example.com/a.jpg 1x, https://cdn.example.com/a@2x.jpg 2x" width="640" height="480" alt="Product">',
    );

    expect(out).toContain('colspan="2"');
    expect(out).toContain('rowspan="3"');
    expect(out).toContain("srcset=");
    expect(out).toContain('width="640"');
    expect(out).toContain('alt="Product"');
  });

  it("adds noopener noreferrer to _blank links", () => {
    const out = sanitizeWpHtml('<a href="https://example.com" target="_blank">x</a>');

    expect(out).toContain('target="_blank"');
    expect(out).toContain('rel="noopener noreferrer"');
  });

  it("leaves Thai text unchanged", () => {
    const thai = "สินค้าพร้อมส่ง ราคาถูก";
    expect(sanitizeWpHtml(`<p>${thai}</p>`)).toBe(`<p>${thai}</p>`);
  });
});

describe("mapPost", () => {
  it("sanitizes contentHtml", () => {
    const post = mapPost({
      id: 9,
      slug: "post",
      date: "2024-08-01",
      title: { rendered: "Title" },
      excerpt: { rendered: "Excerpt" },
      content: {
        rendered: '<p>Safe</p><script>alert("xss")</script><a href="javascript:alert(1)">Bad</a>',
      },
    });

    expect(post.contentHtml).toContain("<p>Safe</p>");
    expect(post.contentHtml).not.toContain("<script");
    expect(post.contentHtml).not.toMatch(/javascript:/i);
    expect(post.contentHtml).not.toContain("alert");
    expect(post.contentHtml).toContain("Bad");
  });
});
