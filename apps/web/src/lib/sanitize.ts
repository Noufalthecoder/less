/**
 * Deterministic allowlist HTML sanitiser for text blocks.
 * The API is the primary sanitiser; this is defence in depth and runs identically
 * on the server (SSR) and in the browser, so it cannot cause hydration mismatches.
 */
const ALLOWED_TAGS = new Set([
  "p", "br", "strong", "b", "em", "i", "u", "s", "ul", "ol", "li", "a", "span", "code", "blockquote", "h4", "sub", "sup",
]);
const VOID_TAGS = new Set(["br"]);
const SAFE_HREF = /^(https?:|mailto:|#|\/)/i;

function escapeAttr(v: string): string {
  return v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function sanitizeHtml(input: string): string {
  if (!input) return "";
  let html = input
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|iframe|object|embed|template|noscript)\b[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<(script|style|iframe|object|embed|template|noscript)\b[^>]*\/?>/gi, "");

  html = html.replace(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>/g, (_m, slash: string, rawTag: string, attrs: string) => {
    const tag = rawTag.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) return "";
    if (slash) return VOID_TAGS.has(tag) ? "" : `</${tag}>`;
    if (tag === "a") {
      const m = /\shref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attrs);
      const href = (m?.[1] ?? m?.[2] ?? m?.[3] ?? "").trim();
      if (href && SAFE_HREF.test(href)) {
        return `<a href="${escapeAttr(href)}" rel="noopener noreferrer nofollow" target="_blank">`;
      }
      return "<a>";
    }
    return `<${tag}>`;
  });

  // Neutralise any remaining '<' that isn't part of an allowed tag we emitted.
  return html.replace(/<(?!\/?(?:p|br|strong|b|em|i|u|s|ul|ol|li|a|span|code|blockquote|h4|sub|sup)\b)/gi, "&lt;");
}

/** Strip all tags, for plain-text previews (e.g. chat context chip). */
export function htmlToText(input: string): string {
  return input
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}
