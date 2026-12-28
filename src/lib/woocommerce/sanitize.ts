import sanitizeHtml from "sanitize-html";

const ALLOWED_TAGS = [
  "p",
  "br",
  "hr",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "span",
  "div",
  "section",
  "article",
  "blockquote",
  "cite",
  "q",
  "pre",
  "code",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "del",
  "ins",
  "sub",
  "sup",
  "small",
  "mark",
  "abbr",
  "ul",
  "ol",
  "li",
  "dl",
  "dt",
  "dd",
  "figure",
  "figcaption",
  "table",
  "caption",
  "colgroup",
  "col",
  "thead",
  "tbody",
  "tfoot",
  "tr",
  "th",
  "td",
  "a",
  "img",
  "picture",
  "source",
  "video",
  "iframe",
];

const ALLOWED_ATTRIBUTES: Record<string, string[]> = {
  "*": ["class", "style", "dir", "lang", "title"],
  h1: ["id"],
  h2: ["id"],
  h3: ["id"],
  h4: ["id"],
  h5: ["id"],
  h6: ["id"],
  a: ["href", "target", "rel", "name"],
  img: ["src", "srcset", "sizes", "alt", "width", "height", "loading", "decoding", "referrerpolicy"],
  video: ["src", "poster", "controls", "width", "height", "preload", "playsinline", "muted", "loop"],
  source: ["src", "srcset", "type", "media", "sizes"],
  th: ["colspan", "rowspan", "scope"],
  td: ["colspan", "rowspan", "scope"],
  col: ["span"],
  colgroup: ["span"],
  ol: ["start", "type", "reversed"],
  iframe: ["src", "width", "height", "title", "allow", "allowfullscreen", "frameborder", "loading", "referrerpolicy"],
};

const IFRAME_HOSTS = new Set([
  "www.youtube.com",
  "www.youtube-nocookie.com",
  "player.vimeo.com",
  "www.facebook.com",
]);

const SAFE_STYLE_VALUE = /^(?![\s\S]*(?:url\s*\(|expression\s*\())[\s\S]*$/i;

const STYLE_PROPERTIES = [
  "color",
  "background-color",
  "text-align",
  "text-decoration",
  "text-indent",
  "text-transform",
  "font-weight",
  "font-style",
  "font-size",
  "line-height",
  "letter-spacing",
  "vertical-align",
  "white-space",
  "list-style-type",
  "margin",
  "margin-top",
  "margin-right",
  "margin-bottom",
  "margin-left",
  "padding",
  "padding-top",
  "padding-right",
  "padding-bottom",
  "padding-left",
  "width",
  "height",
  "max-width",
  "min-width",
  "border",
  "border-top",
  "border-right",
  "border-bottom",
  "border-left",
  "border-width",
  "border-style",
  "border-color",
  "border-top-width",
  "border-right-width",
  "border-bottom-width",
  "border-left-width",
  "border-top-style",
  "border-right-style",
  "border-bottom-style",
  "border-left-style",
  "border-top-color",
  "border-right-color",
  "border-bottom-color",
  "border-left-color",
  "border-radius",
  "border-collapse",
  "border-spacing",
];

const STYLE_RULES: Record<string, RegExp[]> = Object.fromEntries(
  STYLE_PROPERTIES.map((property): [string, RegExp[]] => [property, [SAFE_STYLE_VALUE]]),
);

const ALLOWED_STYLES: Record<string, Record<string, RegExp[]>> = {
  "*": STYLE_RULES,
};

function isAllowedIframeSrc(src: string | undefined): boolean {
  if (!src) return false;
  let url: URL;
  try {
    url = new URL(src);
  } catch {
    return false;
  }
  return url.protocol === "https:" && IFRAME_HOSTS.has(url.hostname.toLowerCase());
}

export function sanitizeWpHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: ALLOWED_ATTRIBUTES,
    allowedSchemes: ["http", "https"],
    allowedSchemesByTag: {
      a: ["http", "https", "mailto", "tel"],
      iframe: ["https"],
    },
    allowProtocolRelative: true,
    selfClosing: ["br", "hr", "img", "col", "source"],
    allowedStyles: ALLOWED_STYLES,
    allowedClasses: {
      "*": [/^wp-/, /^align/, /^size-/, /^has-/],
    },
    transformTags: {
      a: (tagName, attribs) => {
        const next = { ...attribs };
        if (next.target?.toLowerCase() === "_blank") {
          next.rel = "noopener noreferrer";
        }
        return { tagName, attribs: next };
      },
    },
    exclusiveFilter: (frame) => {
      if (frame.tag !== "iframe") return false;
      return !isAllowedIframeSrc(frame.attribs.src);
    },
  });
}
