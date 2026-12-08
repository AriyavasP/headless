import { describe, expect, it } from "vitest";
import { mapPost } from "./posts";

describe("mapPost", () => {
  it("maps title, excerpt, content, date, and the featured image", () => {
    const post = mapPost({
      id: 7,
      slug: "glow-and-go",
      date: "2024-05-01T09:00:00",
      title: { rendered: "Glow &amp; <em>Go</em>" },
      excerpt: { rendered: "<p>Tip &amp; tricks&hellip;</p>" },
      content: { rendered: "<p>Body</p>" },
      _embedded: {
        "wp:featuredmedia": [{ source_url: "https://example.com/a.jpg", alt_text: "A jar" }],
      },
    });

    expect(post).toEqual({
      id: 7,
      slug: "glow-and-go",
      title: "Glow & Go",
      excerpt: "Tip & tricks…",
      date: "2024-05-01T09:00:00",
      image: { src: "https://example.com/a.jpg", alt: "A jar" },
      contentHtml: "<p>Body</p>",
    });
  });

  it("strips tags, collapses whitespace, and removes a trailing ellipsis marker", () => {
    const post = mapPost({
      id: 2,
      slug: "space",
      date: "2024-06-01",
      title: { rendered: "<p>  A   title  </p>" },
      excerpt: { rendered: "<p>  Many   words [&hellip;] </p>" },
    });

    expect(post.title).toBe("A title");
    expect(post.excerpt).toBe("Many words");
    expect(post.image).toBeNull();
    expect(post.contentHtml).toBe("");
  });

  it("uses alt_text or an empty string and defaults missing content to empty", () => {
    const post = mapPost({
      id: 3,
      slug: "alt",
      date: "2024-07-01",
      title: { rendered: "Alt" },
      excerpt: { rendered: "Text" },
      _embedded: {
        "wp:featuredmedia": [{ source_url: "https://example.com/alt.jpg" }],
      },
    });

    expect(post.image).toEqual({ src: "https://example.com/alt.jpg", alt: "" });
    expect(post.contentHtml).toBe("");
  });
});
