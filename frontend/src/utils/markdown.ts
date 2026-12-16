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
  ],
  FORBID_ATTR: ["style", "srcset", "formaction"],
  ALLOWED_URI_REGEXP: /^(?:https?:|mailto:|\/|#)/i,
};

function hardenMarkdownNode(node: Element) {
  if (node.tagName === "IMG") {
    const src = node.getAttribute("src")?.trim() ?? "";
    if (!src.startsWith("/") || src.startsWith("//")) {
      node.removeAttribute("src");
    }
  }

  if (node.tagName === "A") {
    const href = node.getAttribute("href")?.trim() ?? "";
    if (/^https?:/i.test(href)) {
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
