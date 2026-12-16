// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { parseMarkdown } from "./markdown";

describe("parseMarkdown", () => {
  it("strips style tags, inline styles, forms, and remote tracking images", () => {
    const html = parseMarkdown(
      [
        "<style>body { display: none }</style>",
        '<div style="position:fixed;inset:0;z-index:9999">Overlay</div>',
        '<form action="https://evil.example"><input type="password"><button>Go</button></form>',
        '<img src="https://evil.example/pixel.png" alt="track">',
        '<img src="/images/01001" alt="local">',
        "[External](https://example.com/guide)",
      ].join("\n\n"),
    );

    expect(html).not.toContain("<style");
    expect(html).not.toContain("style=");
    expect(html).not.toContain("<form");
    expect(html).not.toContain("<input");
    expect(html).not.toContain("<button");
    expect(html).not.toContain("evil.example/pixel.png");
    expect(html).toContain('src="/images/01001"');
    expect(html).toContain('rel="noopener noreferrer nofollow"');
  });
});
