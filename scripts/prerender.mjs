// Runs after `vite build`: writes the text of every page into the HTML, so
// search engines and AI assistants that do not run JavaScript can read it.
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { pages, image } from "../.ssr/entry-server.js";

const OUT = new URL("../build/", import.meta.url);
const template = await readFile(new URL("index.html", OUT), "utf8");

const escape = (text) =>
  text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

function fill(text, marker, value) {
  if (text.split(marker).length !== 2) {
    throw new Error(`${marker} must occur exactly once in index.html`);
  }
  return text.replace(marker, () => value);
}

function head({ title, description, url }) {
  const t = escape(title);
  const d = escape(description);
  return `<title>${t}</title>
  <meta name="description" content="${d}" />
  <link rel="canonical" href="${url}" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="${t}" />
  <meta property="og:description" content="${d}" />
  <meta property="og:url" content="${url}" />
  <meta property="og:image" content="${image}" />
  <meta name="twitter:card" content="summary_large_image" />`;
}

for (const page of pages) {
  let html = fill(template, "<!--page-head-->", head(page));
  html = fill(html, "<!--page-body-->", page.html);
  if (page.path) {
    // the guides are plain text, they do not need the app
    html = html
      .replace(/\s*<script type="module"[^>]*><\/script>/g, "")
      .replace(/\s*<link rel="modulepreload"[^>]*>/g, "")
      .replace(/\s*<noscript>.*?<\/noscript>/g, "");
  }
  await mkdir(new URL(page.path, OUT), { recursive: true });
  await writeFile(new URL(`${page.path}index.html`, OUT), html);
}

await writeFile(
  new URL("sitemap.xml", OUT),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map((p) => `  <url><loc>${p.url}</loc></url>`).join("\n")}
</urlset>
`
);
await rm(new URL("../.ssr/", import.meta.url), { recursive: true });
console.log(`Prerendered ${pages.length} pages and sitemap.xml`);
