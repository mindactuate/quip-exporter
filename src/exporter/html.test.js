import { it, expect } from "vitest";
import { rewriteBlobs, extensionForContentType, escapeHtml } from "./html";

it("rewrites images with single and double quotes and attachments, downloading each blob once", async () => {
  const html =
    `<p>x</p><img src='/blob/T1/a'><img src="/blob/T1/a"><img src="https://quip.com/blob/T1/b">` +
    `<a href="/blob/T1/c">file</a><a href="https://example.com">ext</a><img src="data:image/png;base64,xx">`;
  const seen = [];
  const out = await rewriteBlobs(html, async (ref) => {
    seen.push(`${ref.kind}:${ref.path}`);
    return `local/${ref.blobId}`;
  });
  expect(seen).toEqual(["image:blob/T1/a", "image:blob/T1/b", "file:blob/T1/c"]);
  expect(out).toContain('<img src="local/a"><img src="local/a"><img src="local/b">');
  expect(out).toContain('<a href="local/c">file</a>');
  expect(out).toContain('href="https://example.com"');
  expect(out).toContain("data:image/png");
});

it("keeps the original reference when a download fails", async () => {
  const html = `<img src="/blob/T1/a">`;
  expect(await rewriteBlobs(html, async () => null)).toBe(html);
});

it("maps content types to extensions", () => {
  expect(extensionForContentType("image/jpeg", "png")).toBe("jpg");
  expect(extensionForContentType("image/gif; charset=binary", "png")).toBe("gif");
  expect(extensionForContentType("", "png")).toBe("png");
});

it("escapes html", () => {
  expect(escapeHtml(`<b a="x">&'`)).toBe("&lt;b a=&quot;x&quot;&gt;&amp;&#39;");
});
