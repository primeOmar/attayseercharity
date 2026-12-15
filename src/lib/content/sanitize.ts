import "server-only";
import sanitizeHtml from "sanitize-html";

/**
 * Allow-list for editor HTML: formatting, links, images and YouTube/Vimeo
 * embeds only. Scripts, styles, event handlers and other iframes are removed.
 */
export function sanitizeRichText(html: string) {
  return sanitizeHtml(html, {
    allowedTags: [
      "p", "br", "h2", "h3", "h4", "strong", "b", "em", "i", "u", "s", "a", "ul", "ol", "li",
      "blockquote", "hr", "code", "pre", "img", "figure", "figcaption", "iframe", "div",
    ],
    allowedAttributes: {
      a: ["href", "target", "rel"],
      img: ["src", "alt", "width", "height", "title"],
      iframe: ["src", "width", "height", "allow", "allowfullscreen", "title", "frameborder"],
      div: ["data-youtube-video"],
    },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    allowedSchemesByTag: { img: ["https"] },
    allowedIframeHostnames: ["www.youtube.com", "www.youtube-nocookie.com", "player.vimeo.com"],
    allowProtocolRelative: false,
    transformTags: {
      a: (_tag, attribs) => {
        const href = attribs.href ?? "";
        const out: Record<string, string> = { href };
        if (/^https?:\/\//i.test(href)) Object.assign(out, { target: "_blank", rel: "noopener noreferrer" });
        return { tagName: "a", attribs: out };
      },
    },
  });
}

/** Plain text from rich text, for summaries and email fallbacks. */
export function richTextToPlain(html: string) {
  return sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} }).replace(/\s+/g, " ").trim();
}
