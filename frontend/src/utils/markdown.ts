import DOMPurify from "dompurify";
import { marked } from "marked";

const MARKDOWN_SANITIZE_CONFIG = {
  FORBID_TAGS: [
    "style",
    "form",
    "input",
    "button",
    "textarea",
    "select",
    "option",
    "iframe",
    "object",
    "embed",
    "svg",
    "math",
    "video",
    "audio",
    "source",
    "track",
    "picture",
  ],
  FORBID_ATTR: ["style", "srcset", "formaction", "background", "poster"],
  ALLOWED_URI_REGEXP: /^(?:https?:|mailto:|\/(?!\/)|#)/i,
};

function isSameOriginUrl(rawUrl: string): boolean {
  try {
    const base = window.location.origin;
    const parsed = new URL(rawUrl, base);
    return parsed.origin === base;
  } catch {
    return false;
  }
}

function hardenMarkdownNode(node: Element) {
  if (node.tagName === "IMG") {
    const src = node.getAttribute("src")?.trim() ?? "";
    if (!src || !isSameOriginUrl(src)) {
      node.removeAttribute("src");
    }
  }

  if (node.tagName === "A") {
    const href = node.getAttribute("href")?.trim() ?? "";
    if (href && !href.startsWith("#") && !isSameOriginUrl(href)) {
      node.setAttribute("rel", "noopener noreferrer nofollow");
    }
  }
}

export function parseMarkdown(content: string): string {
  const rendered = marked.parse(content) as string;
  DOMPurify.addHook("afterSanitizeAttributes", hardenMarkdownNode);
  try {
    return DOMPurify.sanitize(rendered, MARKDOWN_SANITIZE_CONFIG);
  } finally {
    DOMPurify.removeHook("afterSanitizeAttributes", hardenMarkdownNode);
  }
}
